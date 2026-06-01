"""
Analytics Dashboard Endpoints — MODULE 8
"""
from datetime import date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_

from app.core.database import get_db
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User
from app.models.email import EmailMessage, EmailStatus
from app.models.whatsapp import WhatsAppConversation, WhatsAppMessage, MessageDirection
from app.models.agent import AgentConversation

router = APIRouter()


@router.get("/overview")
async def get_overview(
    days: int = Query(default=30, ge=1, le=365),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Main analytics overview dashboard"""
    since = date.today() - timedelta(days=days)
    tenant_id = current_user.tenant_id

    # Email stats
    email_total = (await db.execute(
        select(func.count(EmailMessage.id)).where(
            EmailMessage.tenant_id == tenant_id,
            EmailMessage.created_at >= since,
        )
    )).scalar() or 0

    email_auto_replied = (await db.execute(
        select(func.count(EmailMessage.id)).where(
            EmailMessage.tenant_id == tenant_id,
            EmailMessage.status == EmailStatus.AUTO_REPLIED,
            EmailMessage.created_at >= since,
        )
    )).scalar() or 0

    email_leads = (await db.execute(
        select(func.count(EmailMessage.id)).where(
            EmailMessage.tenant_id == tenant_id,
            EmailMessage.is_lead == True,
            EmailMessage.created_at >= since,
        )
    )).scalar() or 0

    # WhatsApp stats
    wa_conversations = (await db.execute(
        select(func.count(WhatsAppConversation.id)).where(
            WhatsAppConversation.tenant_id == tenant_id,
            WhatsAppConversation.created_at >= since,
        )
    )).scalar() or 0

    wa_messages_in = (await db.execute(
        select(func.count(WhatsAppMessage.id)).where(
            WhatsAppMessage.tenant_id == tenant_id,
            WhatsAppMessage.direction == MessageDirection.INBOUND,
            WhatsAppMessage.created_at >= since,
        )
    )).scalar() or 0

    # AI Agents
    agent_convs = (await db.execute(
        select(func.count(AgentConversation.id)).where(
            AgentConversation.tenant_id == tenant_id,
            AgentConversation.created_at >= since,
        )
    )).scalar() or 0

    return {
        "period_days": days,
        "email": {
            "total_received": email_total,
            "auto_replied": email_auto_replied,
            "leads_detected": email_leads,
            "auto_reply_rate": round(email_auto_replied / email_total * 100, 1) if email_total else 0,
        },
        "whatsapp": {
            "total_conversations": wa_conversations,
            "total_messages_inbound": wa_messages_in,
        },
        "agents": {
            "total_conversations": agent_convs,
        },
    }


@router.get("/email/trends")
async def get_email_trends(
    days: int = Query(default=30),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Daily email trend data for charts"""
    tenant_id = current_user.tenant_id
    since = date.today() - timedelta(days=days)

    result = await db.execute(
        select(
            func.date(EmailMessage.created_at).label("date"),
            func.count(EmailMessage.id).label("total"),
            func.sum(func.cast(EmailMessage.status == EmailStatus.AUTO_REPLIED, func.Integer())).label("auto_replied"),
            func.sum(func.cast(EmailMessage.is_lead == True, func.Integer())).label("leads"),
        ).where(
            EmailMessage.tenant_id == tenant_id,
            EmailMessage.created_at >= since,
        ).group_by(func.date(EmailMessage.created_at)).order_by("date")
    )
    rows = result.all()
    return {
        "labels": [str(r.date) for r in rows],
        "total": [r.total for r in rows],
        "auto_replied": [r.auto_replied or 0 for r in rows],
        "leads": [r.leads or 0 for r in rows],
    }


@router.get("/whatsapp/leads-funnel")
async def get_leads_funnel(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """WhatsApp leads funnel breakdown"""
    from app.models.whatsapp import LeadStage
    tenant_id = current_user.tenant_id

    stages = {}
    for stage in LeadStage:
        count = (await db.execute(
            select(func.count(WhatsAppConversation.id)).where(
                WhatsAppConversation.tenant_id == tenant_id,
                WhatsAppConversation.lead_stage == stage,
            )
        )).scalar() or 0
        stages[stage.value] = count

    return {
        "funnel": stages,
        "total_leads": sum(stages.values()),
    }


@router.get("/ai/cost-tracking")
async def get_ai_cost(
    days: int = Query(default=30),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """AI usage and cost tracking"""
    # Token costs (approximate as of 2025)
    CLAUDE_COST_PER_1K = 0.003  # USD input
    CLAUDE_COST_OUT_PER_1K = 0.015  # USD output

    total_tokens = (await db.execute(
        select(func.sum(EmailMessage.ai_tokens_used)).where(
            EmailMessage.tenant_id == current_user.tenant_id,
        )
    )).scalar() or 0

    estimated_cost = (total_tokens / 1000) * CLAUDE_COST_PER_1K

    return {
        "total_tokens_used": total_tokens,
        "estimated_cost_usd": round(estimated_cost, 4),
        "estimated_cost_tzs": round(estimated_cost * 2600, 0),
        "by_module": {
            "email_automation": total_tokens,
            "whatsapp": 0,
            "knowledge_base": 0,
            "agents": 0,
        },
    }


@router.get("/whatsapp/language-breakdown")
async def get_language_breakdown(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Language distribution for Tanzania market insights"""
    from sqlalchemy import case
    result = await db.execute(
        select(
            WhatsAppConversation.detected_language,
            func.count(WhatsAppConversation.id).label("count"),
        ).where(
            WhatsAppConversation.tenant_id == current_user.tenant_id,
        ).group_by(WhatsAppConversation.detected_language)
    )
    rows = result.all()
    total = sum(r.count for r in rows)
    return {
        "languages": [
            {
                "language": r.detected_language or "unknown",
                "count": r.count,
                "percentage": round(r.count / total * 100, 1) if total else 0,
            }
            for r in rows
        ],
        "total_conversations": total,
    }
