"""Webhooks endpoint — outbound webhook subscriptions"""
from fastapi import APIRouter
router = APIRouter()

@router.get("/events")
async def list_webhook_events():
    return {
        "available_events": [
            "email.received", "email.auto_replied", "email.escalated", "email.lead_detected",
            "whatsapp.message_received", "whatsapp.lead_detected", "whatsapp.appointment_booked",
            "whatsapp.escalated", "agent.conversation_started", "agent.escalated",
            "subscription.upgraded", "subscription.cancelled",
        ]
    }
