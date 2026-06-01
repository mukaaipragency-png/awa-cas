"""
MODULE 4: Integration Platform Service
Handles: Zapier, Make.com, n8n, HubSpot, Salesforce, Google Sheets, Calendly, etc.
"""
import json
from typing import Optional
import httpx
from app.core.config import settings
from app.core.redis_client import get_redis


class IntegrationService:
    """
    Manages third-party integrations.
    Supports native integrations + n8n webhook triggers.
    """

    def __init__(self, tenant_id: str, integration_config: dict):
        self.tenant_id = tenant_id
        self.config = integration_config

    # ── n8n Workflow Triggers ─────────────────────────────────

    async def trigger_n8n_workflow(
        self,
        workflow_name: str,
        data: dict,
        timeout: int = 30,
    ) -> dict:
        """Trigger an n8n webhook workflow"""
        webhook_url = self.config.get("n8n_webhook_url")
        if not webhook_url:
            webhook_url = f"{settings.N8N_URL}/webhook/{workflow_name}"

        try:
            async with httpx.AsyncClient() as client:
                resp = await client.post(
                    webhook_url,
                    json={"tenant_id": self.tenant_id, **data},
                    headers={"Authorization": f"Bearer {settings.N8N_API_KEY}"},
                    timeout=timeout,
                )
                return resp.json() if resp.status_code < 400 else {"error": resp.text}
        except Exception as e:
            return {"error": str(e)}

    # ── HubSpot CRM ───────────────────────────────────────────

    async def create_hubspot_contact(self, lead_data: dict) -> dict:
        """Create a contact in HubSpot CRM"""
        api_key = self.config.get("hubspot_api_key", "")
        if not api_key:
            return {"error": "HubSpot not configured"}

        properties = {
            "email": lead_data.get("email", ""),
            "firstname": lead_data.get("first_name", ""),
            "lastname": lead_data.get("last_name", ""),
            "phone": lead_data.get("phone", ""),
            "company": lead_data.get("company", ""),
            "awa_lead_stage": lead_data.get("stage", "new"),
            "awa_lead_source": "AWA-CAS WhatsApp/Email",
        }

        async with httpx.AsyncClient() as client:
            resp = await client.post(
                "https://api.hubapi.com/crm/v3/objects/contacts",
                json={"properties": properties},
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
            )
            return resp.json()

    async def create_hubspot_deal(self, deal_data: dict) -> dict:
        """Create a deal in HubSpot pipeline"""
        api_key = self.config.get("hubspot_api_key", "")
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                "https://api.hubapi.com/crm/v3/objects/deals",
                json={"properties": {
                    "dealname": deal_data.get("name", "New Lead"),
                    "amount": deal_data.get("estimated_value", 0),
                    "pipeline": "default",
                    "dealstage": "appointmentscheduled",
                }},
                headers={"Authorization": f"Bearer {api_key}"},
            )
            return resp.json()

    # ── Google Sheets ─────────────────────────────────────────

    async def append_to_google_sheet(
        self,
        spreadsheet_id: str,
        sheet_name: str,
        row_data: list,
        access_token: str,
    ) -> dict:
        """Append a row to a Google Sheet"""
        url = f"https://sheets.googleapis.com/v4/spreadsheets/{spreadsheet_id}/values/{sheet_name}:append"
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                url,
                params={"valueInputOption": "USER_ENTERED", "insertDataOption": "INSERT_ROWS"},
                json={"values": [row_data]},
                headers={"Authorization": f"Bearer {access_token}"},
            )
            return resp.json()

    async def sync_lead_to_sheet(self, lead: dict, access_token: str) -> dict:
        """Sync a qualified lead to Google Sheets"""
        spreadsheet_id = self.config.get("google_sheet_id", "")
        if not spreadsheet_id:
            return {"error": "Google Sheets not configured"}

        row = [
            lead.get("name", ""),
            lead.get("phone", ""),
            lead.get("email", ""),
            lead.get("company", ""),
            lead.get("stage", ""),
            lead.get("score", ""),
            lead.get("source", "AWA-CAS"),
            lead.get("created_at", ""),
        ]
        return await self.append_to_google_sheet(spreadsheet_id, "Leads", row, access_token)

    # ── Calendly ─────────────────────────────────────────────

    async def create_calendly_event(
        self,
        event_type_uri: str,
        invitee_name: str,
        invitee_email: str,
    ) -> dict:
        """Create a Calendly scheduling link"""
        # Calendly v2 API - get scheduling link
        api_key = self.config.get("calendly_api_key", "")
        if not api_key:
            return {"error": "Calendly not configured"}

        async with httpx.AsyncClient() as client:
            resp = await client.post(
                "https://api.calendly.com/scheduling_links",
                json={
                    "max_event_count": 1,
                    "owner": event_type_uri,
                    "owner_type": "EventType",
                },
                headers={"Authorization": f"Bearer {api_key}"},
            )
            data = resp.json()
            return {
                "booking_url": data.get("resource", {}).get("booking_url", ""),
                "calendly_response": data,
            }

    # ── Stripe Payments ───────────────────────────────────────

    async def create_payment_link(self, amount_tzs: int, description: str) -> dict:
        """Create a Stripe payment link"""
        import stripe
        stripe.api_key = settings.STRIPE_SECRET_KEY

        try:
            session = stripe.checkout.Session.create(
                payment_method_types=["card"],
                line_items=[{
                    "price_data": {
                        "currency": "tzs",
                        "product_data": {"name": description},
                        "unit_amount": amount_tzs * 100,
                    },
                    "quantity": 1,
                }],
                mode="payment",
                success_url=f"{settings.FRONTEND_URL}/payment/success",
                cancel_url=f"{settings.FRONTEND_URL}/payment/cancel",
                metadata={"tenant_id": self.tenant_id},
            )
            return {"checkout_url": session.url, "session_id": session.id}
        except Exception as e:
            return {"error": str(e)}

    # ── Zapier Webhook ────────────────────────────────────────

    async def trigger_zapier(self, event_type: str, data: dict) -> dict:
        """Trigger a Zapier webhook"""
        zapier_url = self.config.get("zapier_webhook_url")
        if not zapier_url:
            return {"skipped": True, "reason": "Zapier not configured"}

        async with httpx.AsyncClient() as client:
            resp = await client.post(
                zapier_url,
                json={"event": event_type, "tenant_id": self.tenant_id, "data": data},
                timeout=15,
            )
            return {"status": resp.status_code, "zapier_response": resp.text[:200]}

    # ── Make.com (formerly Integromat) ────────────────────────

    async def trigger_make_scenario(self, webhook_url: str, data: dict) -> dict:
        """Trigger a Make.com scenario via webhook"""
        async with httpx.AsyncClient() as client:
            resp = await client.post(webhook_url, json=data, timeout=15)
            return {"status": resp.status_code}

    # ── Event Bus (Redis Pub/Sub) ─────────────────────────────

    async def publish_event(self, event_type: str, payload: dict) -> None:
        """Publish an integration event to Redis for n8n/Zapier pickup"""
        redis = await get_redis()
        event = json.dumps({
            "type": event_type,
            "tenant_id": self.tenant_id,
            "payload": payload,
        })
        await redis.publish(f"awa_events:{self.tenant_id}", event)
        await redis.lpush(f"awa_event_queue:{self.tenant_id}", event)
        await redis.expire(f"awa_event_queue:{self.tenant_id}", 86400)

    # ── Unified Lead Push ─────────────────────────────────────

    async def push_lead(self, lead: dict, channels: list[str]) -> dict:
        """
        Push a qualified lead to all configured integrations.
        Channels: hubspot, sheets, zapier, n8n, crm
        """
        results = {}
        access_token = self.config.get("google_access_token", "")

        if "hubspot" in channels and self.config.get("hubspot_api_key"):
            results["hubspot"] = await self.create_hubspot_contact(lead)

        if "sheets" in channels and self.config.get("google_sheet_id"):
            results["sheets"] = await self.sync_lead_to_sheet(lead, access_token)

        if "zapier" in channels and self.config.get("zapier_webhook_url"):
            results["zapier"] = await self.trigger_zapier("lead_qualified", lead)

        if "n8n" in channels:
            results["n8n"] = await self.trigger_n8n_workflow("lead-qualified", lead)

        # Always publish to internal event bus
        await self.publish_event("lead.qualified", lead)

        return results
