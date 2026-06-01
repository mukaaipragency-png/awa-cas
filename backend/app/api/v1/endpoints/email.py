"""
Email Automation Endpoints — MODULE 1
"""
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel, EmailStr
import uuid

from app.core.database import get_db
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User
from app.models.email import EmailAccount, EmailMessage, EmailThread, EmailStatus, EmailProvider
from app.services.email.email_ai_service import EmailAIService
from app.services.email.gmail_service import GmailService
from app.services.reliability.reliability_engine import ReliabilityEngine

router = APIRouter()
ai_service = EmailAIService()
reliability = ReliabilityEngine()


# ── Schemas ───────────────────────────────────────────────────────────────

class ConnectEmailRequest(BaseModel):
    provider: str = "gmail"
    access_token: str
    refresh_token: str
    email_address: str
    display_name: Optional[str] = None
    auto_reply_enabled: bool = True
    auto_reply_threshold: float = 0.85
    knowledge_base_id: Optional[str] = None


class ProcessEmailRequest(BaseModel):
    message_id: str
    force_reply: bool = False
    override_language: Optional[str] = None


class ApproveReplyRequest(BaseModel):
    message_id: str
    approved_draft: str
    send_immediately: bool = True


class ManualReplyRequest(BaseModel):
    thread_id: str
    reply_body: str
    subject: Optional[str] = None


# ── Email Account Management ──────────────────────────────────────────────

@router.post("/accounts", status_code=201)
async def connect_email_account(
    data: ConnectEmailRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Connect a Gmail account to AWA-CAS"""
    from app.core.security import hash_password
    # In production: encrypt tokens before storing
    account = EmailAccount(
        tenant_id=current_user.tenant_id,
        user_id=current_user.id,
        email_address=data.email_address,
        display_name=data.display_name or data.email_address,
        provider=EmailProvider(data.provider),
        access_token_encrypted=data.access_token,  # TODO: encrypt
        refresh_token_encrypted=data.refresh_token,
        auto_reply_enabled=data.auto_reply_enabled,
        auto_reply_threshold=data.auto_reply_threshold,
        is_active=True,
    )
    db.add(account)
    await db.commit()
    await db.refresh(account)
    return {"id": str(account.id), "email": account.email_address, "status": "connected"}


@router.get("/accounts")
async def list_email_accounts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(EmailAccount).where(
            EmailAccount.tenant_id == current_user.tenant_id,
            EmailAccount.is_active == True,
        )
    )
    accounts = result.scalars().all()
    return [
        {"id": str(a.id), "email": a.email_address, "provider": a.provider,
         "auto_reply_enabled": a.auto_reply_enabled}
        for a in accounts
    ]


# ── Email Processing ──────────────────────────────────────────────────────

@router.post("/process/{account_id}")
async def sync_and_process_emails(
    account_id: str,
    background_tasks: BackgroundTasks,
    limit: int = Query(default=20, le=50),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Sync unread emails from Gmail and process with AI"""
    result = await db.execute(
        select(EmailAccount).where(
            EmailAccount.id == account_id,
            EmailAccount.tenant_id == current_user.tenant_id,
        )
    )
    account = result.scalar_one_or_none()
    if not account:
        raise HTTPException(status_code=404, detail="Email account not found")

    background_tasks.add_task(
        _process_emails_background, account, current_user.tenant_id, db
    )
    return {"message": "Email sync started in background", "account": account.email_address}


async def _process_emails_background(account: EmailAccount, tenant_id: str, db: AsyncSession):
    """Background task: fetch + analyze + optionally auto-reply"""
    gmail = GmailService(
        access_token=account.access_token_encrypted,
        refresh_token=account.refresh_token_encrypted,
    )

    messages = await gmail.list_unread_messages(max_results=20)
    for msg_ref in messages:
        try:
            msg_data = await gmail.get_message(msg_ref["id"])

            # Validate input safety
            input_check = reliability.validate_input(msg_data.get("body_text", ""))
            if not input_check["safe"]:
                continue

            # AI Analysis
            analysis = await ai_service.analyze_email(
                subject=msg_data["subject"],
                body=msg_data["body_text"],
                sender_email=msg_data["sender_email"],
                tenant_id=str(tenant_id),
            )

            # Determine routing
            routing = await ai_service.classify_for_routing(
                analysis, account.auto_reply_threshold
            )

            # Store message
            email_msg = EmailMessage(
                tenant_id=tenant_id,
                account_id=account.id,
                gmail_message_id=msg_data["gmail_message_id"],
                sender_email=msg_data["sender_email"],
                sender_name=msg_data["sender_name"],
                subject=msg_data["subject"],
                body_text=msg_data["body_text"],
                body_html=msg_data.get("body_html", ""),
                is_inbound=True,
                intent=analysis.get("intent"),
                sentiment=analysis.get("sentiment"),
                priority_score=analysis.get("priority_score", 0.5),
                confidence_score=analysis.get("confidence_score", 0.5),
                detected_language=analysis.get("detected_language", "en"),
                is_spam=analysis.get("is_spam", False),
                is_lead=analysis.get("is_lead", False),
                extracted_entities=analysis.get("extracted_entities", {}),
                status=EmailStatus.PROCESSING,
            )
            db.add(email_msg)
            await db.flush()

            # Generate AI reply
            if routing != "ignore" and not analysis.get("is_spam"):
                reply_data = await ai_service.generate_reply(
                    subject=msg_data["subject"],
                    body=msg_data["body_text"],
                    sender_email=msg_data["sender_email"],
                    sender_name=msg_data["sender_name"],
                    analysis=analysis,
                    knowledge_base_id=None,
                    business_name="Automate With AI Tanzania",
                    language=analysis.get("detected_language", "en"),
                )
                email_msg.ai_draft = reply_data["draft"]
                email_msg.knowledge_sources = reply_data["knowledge_sources"]
                email_msg.ai_model_used = reply_data["ai_model"]
                email_msg.ai_tokens_used = reply_data["tokens_used"]

                if routing == "auto_reply" and account.auto_reply_enabled:
                    # Validate response
                    validation = await reliability.validate_response(
                        reply_data["draft"], "\n".join(reply_data["knowledge_sources"])
                    )
                    if validation.get("routing") == "auto_send":
                        await gmail.send_reply(
                            to=msg_data["sender_email"],
                            subject=f"Re: {msg_data['subject']}",
                            body=reply_data["draft"],
                            thread_id=msg_data["gmail_thread_id"],
                        )
                        email_msg.status = EmailStatus.AUTO_REPLIED
                        email_msg.sent_response = reply_data["draft"]
                    else:
                        email_msg.status = EmailStatus.AWAITING_APPROVAL
                elif routing == "awaiting_approval":
                    email_msg.status = EmailStatus.AWAITING_APPROVAL
                elif routing == "escalate":
                    email_msg.status = EmailStatus.ESCALATED

            await gmail.mark_as_read(msg_ref["id"])
            await db.commit()

        except Exception as e:
            print(f"Error processing email {msg_ref['id']}: {e}")
            continue


@router.get("/messages")
async def list_messages(
    account_id: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = Query(default=50, le=200),
    offset: int = 0,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List email messages with filters"""
    query = select(EmailMessage).where(EmailMessage.tenant_id == current_user.tenant_id)
    if account_id:
        query = query.where(EmailMessage.account_id == account_id)
    if status:
        query = query.where(EmailMessage.status == status)
    query = query.order_by(EmailMessage.created_at.desc()).limit(limit).offset(offset)

    result = await db.execute(query)
    messages = result.scalars().all()
    return [
        {
            "id": str(m.id),
            "sender": m.sender_email,
            "subject": m.subject,
            "intent": m.intent,
            "sentiment": m.sentiment,
            "status": m.status,
            "is_lead": m.is_lead,
            "priority_score": m.priority_score,
            "confidence_score": m.confidence_score,
            "detected_language": m.detected_language,
            "created_at": str(m.created_at),
        }
        for m in messages
    ]


@router.post("/approve-reply")
async def approve_and_send_reply(
    data: ApproveReplyRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Approve an AI draft and send the reply"""
    result = await db.execute(
        select(EmailMessage).where(
            EmailMessage.id == data.message_id,
            EmailMessage.tenant_id == current_user.tenant_id,
        )
    )
    msg = result.scalar_one_or_none()
    if not msg:
        raise HTTPException(status_code=404, detail="Message not found")

    # Get account
    acct_result = await db.execute(
        select(EmailAccount).where(EmailAccount.id == msg.account_id)
    )
    account = acct_result.scalar_one_or_none()
    if not account:
        raise HTTPException(status_code=404, detail="Email account not found")

    if data.send_immediately:
        gmail = GmailService(account.access_token_encrypted, account.refresh_token_encrypted)
        await gmail.send_reply(
            to=msg.sender_email,
            subject=f"Re: {msg.subject}",
            body=data.approved_draft,
            thread_id=msg.gmail_thread_id or "",
        )
        msg.status = EmailStatus.SENT
        msg.sent_response = data.approved_draft
        msg.ai_draft_approved = True
        msg.approved_by_id = current_user.id
        await db.commit()
        return {"status": "sent", "message": "Reply sent successfully"}

    msg.ai_draft = data.approved_draft
    msg.ai_draft_approved = True
    await db.commit()
    return {"status": "approved", "message": "Draft approved, ready to send"}


@router.get("/stats")
async def get_email_stats(
    account_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get email automation statistics"""
    base = select(func.count(EmailMessage.id)).where(
        EmailMessage.tenant_id == current_user.tenant_id
    )
    if account_id:
        base = base.where(EmailMessage.account_id == account_id)

    total = (await db.execute(base)).scalar()
    auto_replied = (await db.execute(
        base.where(EmailMessage.status == EmailStatus.AUTO_REPLIED)
    )).scalar()
    leads = (await db.execute(
        base.where(EmailMessage.is_lead == True)
    )).scalar()

    return {
        "total_messages": total,
        "auto_replied": auto_replied,
        "leads_detected": leads,
        "auto_reply_rate": round(auto_replied / total * 100, 1) if total else 0,
    }
