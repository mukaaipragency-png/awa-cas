"""
WhatsApp Automation Endpoints — MODULE 2
"""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Request, Header, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.core.config import settings
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User
from app.models.whatsapp import (
    WhatsAppAccount, WhatsAppConversation, WhatsAppMessage,
    WhatsAppProvider, ConversationStatus, MessageDirection, MessageType
)
from app.services.whatsapp.whatsapp_service import WhatsAppService
from app.services.whatsapp.whatsapp_bot_engine import WhatsAppBotEngine
from app.services.whatsapp.whatsapp_ai_service import WhatsAppAIService
from app.services.knowledge.rag_service import RAGService
from app.services.reliability.reliability_engine import ReliabilityEngine

router = APIRouter()
reliability = ReliabilityEngine()
rag_service = RAGService()


# ── Schemas ───────────────────────────────────────────────────────────────

class ConnectWhatsAppRequest(BaseModel):
    phone_number: str
    phone_number_id: str
    waba_id: str
    access_token: str
    display_name: Optional[str] = None
    welcome_message: Optional[str] = None
    knowledge_base_id: Optional[str] = None


class SendMessageRequest(BaseModel):
    to: str
    message: str
    message_type: str = "text"


class BroadcastRequest(BaseModel):
    phone_numbers: list[str]
    template_name: str
    language_code: str = "en"
    components: Optional[list] = None


# ── Account Management ────────────────────────────────────────────────────

@router.post("/accounts", status_code=201)
async def connect_whatsapp_account(
    data: ConnectWhatsAppRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Connect a WhatsApp Business account"""
    account = WhatsAppAccount(
        tenant_id=current_user.tenant_id,
        provider=WhatsAppProvider.META_CLOUD,
        phone_number=data.phone_number,
        phone_number_id=data.phone_number_id,
        waba_id=data.waba_id,
        access_token_encrypted=data.access_token,
        display_name=data.display_name,
        welcome_message=data.welcome_message,
        bot_enabled=True,
        is_active=True,
    )
    db.add(account)
    await db.commit()
    await db.refresh(account)
    return {"id": str(account.id), "phone_number": account.phone_number, "status": "connected"}


@router.get("/accounts")
async def list_whatsapp_accounts(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WhatsAppAccount).where(
            WhatsAppAccount.tenant_id == current_user.tenant_id,
            WhatsAppAccount.is_active == True,
        )
    )
    accounts = result.scalars().all()
    return [
        {"id": str(a.id), "phone": a.phone_number, "display_name": a.display_name,
         "bot_enabled": a.bot_enabled}
        for a in accounts
    ]


# ── Webhook (Meta) ────────────────────────────────────────────────────────

@router.get("/webhook")
async def verify_webhook(
    hub_mode: str = None,
    hub_verify_token: str = None,
    hub_challenge: str = None,
):
    """WhatsApp webhook verification (GET)"""
    result = WhatsAppService.verify_webhook(
        mode=hub_mode or "",
        token=hub_verify_token or "",
        challenge=hub_challenge or "",
    )
    if result:
        return int(result)
    raise HTTPException(status_code=403, detail="Webhook verification failed")


@router.post("/webhook")
async def handle_webhook(
    request: Request,
    background_tasks: BackgroundTasks,
    x_hub_signature_256: Optional[str] = Header(None),
    db: AsyncSession = Depends(get_db),
):
    """Receive and process incoming WhatsApp messages"""
    body = await request.body()

    # Signature verification
    if x_hub_signature_256:
        if not WhatsAppService.verify_webhook_signature(body, x_hub_signature_256):
            raise HTTPException(status_code=401, detail="Invalid webhook signature")

    payload = await request.json()
    parsed = WhatsAppService.parse_webhook_payload(payload)

    if parsed:
        background_tasks.add_task(_process_whatsapp_message, parsed, db)

    return {"status": "ok"}


async def _process_whatsapp_message(parsed: dict, db: AsyncSession):
    """Background: process incoming WhatsApp message through bot engine"""
    phone_number_id = parsed.get("phone_number_id")
    from_phone = parsed.get("from_phone")

    # Find account
    result = await db.execute(
        select(WhatsAppAccount).where(
            WhatsAppAccount.phone_number_id == phone_number_id,
            WhatsAppAccount.is_active == True,
        )
    )
    account = result.scalar_one_or_none()
    if not account:
        return

    # Safety check
    text = parsed.get("text_body", "")
    if text:
        safety = reliability.validate_input(text)
        if not safety["safe"]:
            return

    # Get or create conversation
    conv_result = await db.execute(
        select(WhatsAppConversation).where(
            WhatsAppConversation.account_id == account.id,
            WhatsAppConversation.contact_phone == from_phone,
            WhatsAppConversation.status.in_([ConversationStatus.ACTIVE, ConversationStatus.WAITING_AI]),
        )
    )
    conversation = conv_result.scalar_one_or_none()

    if not conversation:
        # Detect language from first message
        lang = "sw" if any(w in text.lower() for w in ["habari", "karibu", "ndio", "ndiyo", "asante", "tafadhali"]) else "en"
        conversation = WhatsAppConversation(
            tenant_id=account.tenant_id,
            account_id=account.id,
            contact_phone=from_phone,
            contact_name=parsed.get("contact_name", ""),
            status=ConversationStatus.ACTIVE,
            detected_language=lang,
            total_messages=0,
        )
        db.add(conversation)
        await db.flush()

    # Save incoming message
    msg = WhatsAppMessage(
        tenant_id=account.tenant_id,
        conversation_id=conversation.id,
        wa_message_id=parsed.get("wa_message_id"),
        direction=MessageDirection.INBOUND,
        message_type=MessageType(parsed.get("message_type", "text")),
        text_body=text,
        interactive_payload=parsed.get("interactive_reply"),
    )
    db.add(msg)
    conversation.total_messages += 1

    # Run bot engine
    wa_service = WhatsAppService(
        access_token=account.access_token_encrypted,
        phone_number_id=account.phone_number_id,
    )
    ai_service = WhatsAppAIService(business_name=account.display_name or "Automate With AI Tanzania")
    bot = WhatsAppBotEngine(wa_service, rag_service, ai_service)

    conv_dict = {
        "id": str(conversation.id),
        "current_flow": conversation.current_flow,
        "flow_state": conversation.flow_state,
        "context": conversation.context,
        "detected_language": conversation.detected_language,
        "status": conversation.status,
    }

    updated = await bot.process_message(conv_dict, parsed)

    # Update conversation state
    conversation.current_flow = updated.get("current_flow")
    conversation.flow_state = updated.get("flow_state", {})
    conversation.context = updated.get("context", {})
    if updated.get("status") == "escalated":
        conversation.status = ConversationStatus.ESCALATED

    await db.commit()


# ── Send Message ──────────────────────────────────────────────────────────

@router.post("/send/{account_id}")
async def send_message(
    account_id: str,
    data: SendMessageRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Manually send a WhatsApp message"""
    result = await db.execute(
        select(WhatsAppAccount).where(
            WhatsAppAccount.id == account_id,
            WhatsAppAccount.tenant_id == current_user.tenant_id,
        )
    )
    account = result.scalar_one_or_none()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")

    wa = WhatsAppService(account.access_token_encrypted, account.phone_number_id)
    result = await wa.send_text(data.to, data.message)
    return {"status": "sent", "message_id": result.get("messages", [{}])[0].get("id")}


@router.get("/conversations")
async def list_conversations(
    account_id: Optional[str] = None,
    status: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """List WhatsApp conversations"""
    query = select(WhatsAppConversation).where(
        WhatsAppConversation.tenant_id == current_user.tenant_id
    )
    if account_id:
        query = query.where(WhatsAppConversation.account_id == account_id)
    if status:
        query = query.where(WhatsAppConversation.status == status)
    query = query.order_by(WhatsAppConversation.created_at.desc()).limit(100)

    result = await db.execute(query)
    convs = result.scalars().all()
    return [
        {
            "id": str(c.id),
            "contact_phone": c.contact_phone,
            "contact_name": c.contact_name,
            "status": c.status,
            "lead_stage": c.lead_stage,
            "language": c.detected_language,
            "total_messages": c.total_messages,
        }
        for c in convs
    ]


@router.get("/stats")
async def get_whatsapp_stats(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get WhatsApp automation statistics"""
    from sqlalchemy import func
    from app.models.whatsapp import LeadStage

    tenant_id = current_user.tenant_id

    total_convs = (await db.execute(
        select(func.count(WhatsAppConversation.id)).where(
            WhatsAppConversation.tenant_id == tenant_id
        )
    )).scalar() or 0

    active = (await db.execute(
        select(func.count(WhatsAppConversation.id)).where(
            WhatsAppConversation.tenant_id == tenant_id,
            WhatsAppConversation.status == ConversationStatus.ACTIVE,
        )
    )).scalar() or 0

    total_leads = (await db.execute(
        select(func.count(WhatsAppConversation.id)).where(
            WhatsAppConversation.tenant_id == tenant_id,
            WhatsAppConversation.lead_stage != "new",
        )
    )).scalar() or 0

    return {
        "total_conversations": total_convs,
        "active_conversations": active,
        "total_leads": total_leads,
        "bot_enabled": True,
    }


@router.get("/conversations/{conv_id}/messages")
async def get_conversation_messages(
    conv_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get messages for a WhatsApp conversation"""
    result = await db.execute(
        select(WhatsAppMessage).where(
            WhatsAppMessage.conversation_id == conv_id,
            WhatsAppMessage.tenant_id == current_user.tenant_id,
        ).order_by(WhatsAppMessage.created_at.asc()).limit(100)
    )
    msgs = result.scalars().all()
    return [
        {
            "id": str(m.id),
            "direction": m.direction,
            "message_type": m.message_type,
            "text_body": m.text_body,
            "is_ai_generated": m.is_ai_generated,
            "created_at": str(m.created_at),
        }
        for m in msgs
    ]
