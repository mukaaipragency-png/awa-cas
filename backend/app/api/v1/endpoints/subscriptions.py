"""
Billing & Subscription Endpoints — MODULE 10: SaaS
"""
import stripe
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.core.config import settings
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User
from app.models.tenant import Tenant, TenantPlan
from app.models.subscription import Subscription, SubscriptionStatus, PLAN_LIMITS

router = APIRouter()
stripe.api_key = settings.STRIPE_SECRET_KEY


class CreateCheckoutRequest(BaseModel):
    plan: str
    billing_interval: str = "monthly"
    success_url: str
    cancel_url: str


class UpgradePlanRequest(BaseModel):
    new_plan: str


@router.get("/plans")
async def get_plans():
    """Return all available SaaS plans"""
    plans = []
    for plan_name, limits in PLAN_LIMITS.items():
        plans.append({
            "name": plan_name,
            "price_usd_monthly": limits["price_usd_monthly"],
            "price_tzs_monthly": limits["price_tzs_monthly"],
            "features": limits["features"],
            "limits": {
                "users": limits["max_users"],
                "email_accounts": limits["max_email_accounts"],
                "whatsapp_accounts": limits["max_whatsapp_accounts"],
                "monthly_ai_calls": limits["max_monthly_ai_calls"],
                "monthly_emails": limits["max_monthly_emails"],
            },
        })
    return {"plans": plans}


@router.get("/current")
async def get_current_subscription(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get current subscription details"""
    sub_result = await db.execute(
        select(Subscription).where(Subscription.tenant_id == current_user.tenant_id)
        .order_by(Subscription.created_at.desc()).limit(1)
    )
    sub = sub_result.scalar_one_or_none()

    tenant_result = await db.execute(
        select(Tenant).where(Tenant.id == current_user.tenant_id)
    )
    tenant = tenant_result.scalar_one_or_none()

    return {
        "plan": tenant.plan if tenant else "starter",
        "status": sub.status if sub else "trial",
        "limits": PLAN_LIMITS.get(tenant.plan if tenant else "starter", {}),
        "trial_ends_at": tenant.trial_ends_at if tenant else None,
    }


@router.post("/checkout")
async def create_checkout_session(
    data: CreateCheckoutRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a Stripe checkout session"""
    if not settings.STRIPE_SECRET_KEY:
        raise HTTPException(status_code=503, detail="Payment system not configured")

    plan = PLAN_LIMITS.get(data.plan)
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid plan")

    # Price in USD cents
    amount = int((plan.get("price_usd_monthly") or 0) * 100)
    if amount == 0:
        raise HTTPException(status_code=400, detail="Contact sales for Enterprise pricing")

    session = stripe.checkout.Session.create(
        payment_method_types=["card"],
        mode="subscription",
        line_items=[{
            "price_data": {
                "currency": "usd",
                "unit_amount": amount,
                "recurring": {"interval": "month"},
                "product_data": {
                    "name": f"AWA-CAS {data.plan.title()} Plan",
                    "description": f"Automate With AI Tanzania — {data.plan.title()}",
                },
            },
            "quantity": 1,
        }],
        success_url=data.success_url + "?session_id={CHECKOUT_SESSION_ID}",
        cancel_url=data.cancel_url,
        metadata={"tenant_id": str(current_user.tenant_id), "plan": data.plan},
    )
    return {"checkout_url": session.url, "session_id": session.id}


@router.post("/webhook/stripe")
async def stripe_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    """Handle Stripe webhook events"""
    payload = await request.body()
    sig = request.headers.get("stripe-signature", "")

    try:
        event = stripe.Webhook.construct_event(payload, sig, settings.STRIPE_WEBHOOK_SECRET)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    if event["type"] == "checkout.session.completed":
        session = event["data"]["object"]
        tenant_id = session.get("metadata", {}).get("tenant_id")
        plan = session.get("metadata", {}).get("plan", "starter")

        if tenant_id:
            # Update tenant plan
            t_result = await db.execute(select(Tenant).where(Tenant.id == tenant_id))
            tenant = t_result.scalar_one_or_none()
            if tenant:
                tenant.plan = TenantPlan(plan)
                limits = PLAN_LIMITS[plan]
                tenant.max_users = limits["max_users"]
                tenant.max_monthly_ai_calls = limits["max_monthly_ai_calls"]
                await db.commit()

    elif event["type"] == "customer.subscription.deleted":
        sub = event["data"]["object"]
        db_sub_result = await db.execute(
            select(Subscription).where(Subscription.stripe_subscription_id == sub["id"])
        )
        db_sub = db_sub_result.scalar_one_or_none()
        if db_sub:
            db_sub.status = SubscriptionStatus.CANCELLED
            await db.commit()

    return {"received": True}


@router.get("/usage")
async def get_usage(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get current usage vs plan limits"""
    from app.models.email import EmailMessage
    from app.models.whatsapp import WhatsAppMessage
    from sqlalchemy import func
    from datetime import date, timedelta

    period_start = date.today().replace(day=1)
    tenant_id = current_user.tenant_id

    tenant = (await db.execute(select(Tenant).where(Tenant.id == tenant_id))).scalar_one_or_none()
    plan = tenant.plan if tenant else "starter"
    limits = PLAN_LIMITS.get(plan, PLAN_LIMITS["starter"])

    ai_calls = (await db.execute(
        select(func.sum(EmailMessage.ai_tokens_used)).where(EmailMessage.tenant_id == tenant_id)
    )).scalar() or 0

    emails = (await db.execute(
        select(func.count(EmailMessage.id)).where(EmailMessage.tenant_id == tenant_id)
    )).scalar() or 0

    return {
        "period": str(period_start),
        "plan": plan,
        "ai_calls": ai_calls,
        "emails_processed": emails,
        "whatsapp_messages": 0,
        "documents_indexed": 0,
        "limits": {
            "ai_calls": limits["max_monthly_ai_calls"],
            "emails": limits["max_monthly_emails"],
            "whatsapp": limits["max_monthly_whatsapp"],
            "documents": limits.get("max_documents", 50),
        },
    }


@router.get("/invoices")
async def list_invoices(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List billing invoices"""
    from app.models.subscription import BillingInvoice
    result = await db.execute(
        select(BillingInvoice).where(BillingInvoice.tenant_id == current_user.tenant_id)
        .order_by(BillingInvoice.created_at.desc()).limit(20)
    )
    invoices = result.scalars().all()
    return [
        {
            "id": str(i.id),
            "stripe_invoice_id": i.stripe_invoice_id,
            "amount_paid_usd": i.amount_paid_usd,
            "currency": i.currency,
            "status": i.status,
            "due_date": str(i.due_date) if i.due_date else None,
            "invoice_pdf_url": i.invoice_pdf_url,
            "created_at": str(i.created_at),
        }
        for i in invoices
    ]


@router.post("/upgrade")
async def upgrade_plan(
    data: dict,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Upgrade to a new plan"""
    plan = data.get("plan")
    if plan not in PLAN_LIMITS:
        raise HTTPException(status_code=400, detail="Invalid plan")

    if plan == "enterprise":
        return {"status": "contact_sales", "message": "Please contact sales@automatewithai.co.tz"}

    # Create Stripe checkout
    plan_data = PLAN_LIMITS[plan]
    if not plan_data.get("price_usd_monthly"):
        raise HTTPException(status_code=400, detail="Cannot auto-upgrade to this plan")

    frontend_url = settings.FRONTEND_URL
    try:
        session = stripe.checkout.Session.create(
            payment_method_types=["card"],
            mode="subscription",
            line_items=[{
                "price_data": {
                    "currency": "usd",
                    "unit_amount": int(plan_data["price_usd_monthly"] * 100),
                    "recurring": {"interval": "month"},
                    "product_data": {"name": f"AWA-CAS {plan.title()}"},
                },
                "quantity": 1,
            }],
            success_url=f"{frontend_url}/dashboard/billing?upgraded=true",
            cancel_url=f"{frontend_url}/dashboard/billing",
            metadata={"tenant_id": str(current_user.tenant_id), "plan": plan},
        )
        return {"checkout_url": session.url, "session_id": session.id}
    except Exception:
        # If Stripe not configured, just update the plan
        tenant = (await db.execute(select(Tenant).where(Tenant.id == current_user.tenant_id))).scalar_one_or_none()
        if tenant:
            tenant.plan = TenantPlan(plan)
            await db.commit()
        return {"status": "upgraded", "plan": plan}


@router.post("/portal")
async def create_billing_portal(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a Stripe billing portal session"""
    tenant_result = await db.execute(select(Tenant).where(Tenant.id == current_user.tenant_id))
    tenant = tenant_result.scalar_one_or_none()

    if not tenant or not tenant.stripe_customer_id:
        raise HTTPException(status_code=400, detail="No billing account found")

    session = stripe.billing_portal.Session.create(
        customer=tenant.stripe_customer_id,
        return_url=f"{settings.ALLOWED_ORIGINS[0]}/settings/billing",
    )
    return {"portal_url": session.url}
