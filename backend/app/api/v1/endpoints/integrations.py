"""
Integration Platform Endpoints — MODULE 4
Zapier, Make.com, n8n, and native integrations
"""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
import httpx

from app.core.config import settings
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User
from app.core.database import get_db

router = APIRouter()


class N8NWebhookTriggerRequest(BaseModel):
    workflow_id: str
    data: dict


class ZapierTriggerRequest(BaseModel):
    zap_id: str
    event_type: str
    payload: dict


class MakeWebhookRequest(BaseModel):
    scenario_id: str
    data: dict


# ── n8n Integration ───────────────────────────────────────────────────────

@router.post("/n8n/trigger")
async def trigger_n8n_workflow(
    data: N8NWebhookTriggerRequest,
    current_user: User = Depends(get_current_user),
):
    """Trigger an n8n workflow"""
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            f"{settings.N8N_URL}/webhook/{data.workflow_id}",
            headers={"X-N8N-API-Key": settings.N8N_API_KEY},
            json={**data.data, "tenant_id": str(current_user.tenant_id)},
        )
        if resp.status_code not in (200, 201):
            raise HTTPException(status_code=resp.status_code, detail=f"n8n error: {resp.text}")
        return {"status": "triggered", "workflow_id": data.workflow_id, "response": resp.json()}


@router.get("/n8n/workflows")
async def list_n8n_workflows(current_user: User = Depends(get_current_user)):
    """List available n8n workflows"""
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{settings.N8N_URL}/api/v1/workflows",
            headers={"X-N8N-API-Key": settings.N8N_API_KEY},
        )
        if resp.status_code == 200:
            return resp.json()
        return {"workflows": []}


# ── AWA-CAS Native Event Webhook ──────────────────────────────────────────

@router.post("/events/email-received")
async def on_email_received(
    payload: dict,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
):
    """
    Outbound webhook: fires when an email is received and analyzed.
    Integrators can subscribe to this via n8n/Zapier/Make.
    """
    # Trigger n8n automation for email workflow
    background_tasks.add_task(
        _fire_automation_event, "email.received", payload, str(current_user.tenant_id)
    )
    return {"status": "event_fired"}


@router.post("/events/lead-detected")
async def on_lead_detected(
    payload: dict,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
):
    background_tasks.add_task(
        _fire_automation_event, "lead.detected", payload, str(current_user.tenant_id)
    )
    return {"status": "event_fired"}


@router.post("/events/appointment-booked")
async def on_appointment_booked(
    payload: dict,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
):
    background_tasks.add_task(
        _fire_automation_event, "appointment.booked", payload, str(current_user.tenant_id)
    )
    return {"status": "event_fired"}


async def _fire_automation_event(event_type: str, payload: dict, tenant_id: str):
    """Fire event to n8n for automation processing"""
    if not settings.N8N_URL or not settings.N8N_API_KEY:
        return
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            await client.post(
                f"{settings.N8N_URL}/webhook/awa-events",
                json={"event_type": event_type, "payload": payload, "tenant_id": tenant_id},
                headers={"X-AWA-Secret": settings.SECRET_KEY[:16]},
            )
    except Exception:
        pass


# ── Integration Status ────────────────────────────────────────────────────

@router.get("/status")
async def integration_status(current_user: User = Depends(get_current_user)):
    """Check status of all integrations"""
    statuses = {}

    # n8n
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            resp = await client.get(f"{settings.N8N_URL}/healthz")
            statuses["n8n"] = {"status": "connected", "url": settings.N8N_URL}
    except Exception:
        statuses["n8n"] = {"status": "disconnected"}

    # WhatsApp Meta API
    statuses["whatsapp_meta"] = {"status": "configured" if settings.WHATSAPP_ACCESS_TOKEN else "not_configured"}

    # Gmail
    statuses["gmail"] = {"status": "configured" if settings.GMAIL_CLIENT_ID else "not_configured"}

    # Stripe
    statuses["stripe"] = {"status": "configured" if settings.STRIPE_SECRET_KEY else "not_configured"}

    return {"integrations": statuses}


# ── n8n Workflow Definitions for AWA-CAS ─────────────────────────────────
N8N_WORKFLOWS = {
    "email_to_crm": {
        "name": "Email Lead → CRM",
        "description": "When AWA-CAS detects a lead email, add to HubSpot/Salesforce",
        "trigger": "email.lead_detected",
        "actions": ["hubspot.create_contact", "slack.notify_sales"],
    },
    "whatsapp_booking_calendar": {
        "name": "WhatsApp Booking → Google Calendar",
        "description": "When appointment booked via WhatsApp, create Google Calendar event",
        "trigger": "appointment.booked",
        "actions": ["google_calendar.create_event", "whatsapp.send_confirmation"],
    },
    "email_escalation_slack": {
        "name": "Escalated Email → Slack",
        "description": "When email is escalated, notify team on Slack",
        "trigger": "email.escalated",
        "actions": ["slack.send_message"],
    },
    "weekly_analytics_report": {
        "name": "Weekly Analytics Report",
        "description": "Send weekly performance report to admin",
        "trigger": "schedule.weekly",
        "actions": ["awa_cas.get_analytics", "gmail.send_report"],
    },
}
