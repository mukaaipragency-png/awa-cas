"""
MODULE 2: WhatsApp Business API Service
Meta Cloud API integration — Messages, Templates, Webhooks, Media
"""
import hmac
import hashlib
import httpx
from typing import Optional
from app.core.config import settings


META_GRAPH_URL = "https://graph.facebook.com/v19.0"


class WhatsAppService:
    """
    Full WhatsApp Business Cloud API integration.
    Handles: Send messages, Templates, Interactive messages, Media, Webhooks
    """

    def __init__(self, access_token: str, phone_number_id: str):
        self.access_token = access_token
        self.phone_number_id = phone_number_id
        self.base_url = f"{META_GRAPH_URL}/{phone_number_id}"
        self.headers = {
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }

    # ── Verification ──────────────────────────────────────────
    @staticmethod
    def verify_webhook(mode: str, token: str, challenge: str) -> Optional[str]:
        if mode == "subscribe" and token == settings.WHATSAPP_VERIFY_TOKEN:
            return challenge
        return None

    @staticmethod
    def verify_webhook_signature(payload: bytes, signature: str) -> bool:
        """Verify X-Hub-Signature-256 from Meta"""
        expected = hmac.new(
            settings.WHATSAPP_WEBHOOK_SECRET.encode(),
            payload,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(f"sha256={expected}", signature)

    # ── Send Text Message ─────────────────────────────────────
    async def send_text(self, to: str, body: str, preview_url: bool = False) -> dict:
        """Send a plain text WhatsApp message"""
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{self.base_url}/messages",
                headers=self.headers,
                json={
                    "messaging_product": "whatsapp",
                    "recipient_type": "individual",
                    "to": to,
                    "type": "text",
                    "text": {"preview_url": preview_url, "body": body},
                },
            )
            resp.raise_for_status()
            return resp.json()

    # ── Welcome Message ───────────────────────────────────────
    async def send_welcome_message(self, to: str, contact_name: str, language: str = "sw") -> dict:
        """Send welcome message with language detection"""
        messages = {
            "sw": f"Karibu {contact_name}! 🌟 Mimi ni Amara, msaidizi wako wa AI. Ninaweza kukusaidia na nini leo?\n\nAndika:\n1️⃣ *Bidhaa & Huduma*\n2️⃣ *Bei & Maswali*\n3️⃣ *Miadi*\n4️⃣ *Zungumza na Mtu*",
            "en": f"Welcome {contact_name}! 🌟 I'm Amara, your AI assistant. How can I help you today?\n\nType:\n1️⃣ *Products & Services*\n2️⃣ *Pricing & FAQs*\n3️⃣ *Appointments*\n4️⃣ *Talk to a Human*",
            "sw-mix": f"Karibu {contact_name}! 🌟 Mimi ni Amara, your AI assistant. Naweza kukusaidia na nini leo?\n\nPiga:\n1️⃣ *Products & Services*\n2️⃣ *Maswali & Bei*\n3️⃣ *Book Miadi*\n4️⃣ *Human Agent*",
        }
        body = messages.get(language, messages["en"])
        return await self.send_text(to, body)

    # ── Interactive List Message ───────────────────────────────
    async def send_list_menu(
        self,
        to: str,
        header: str,
        body: str,
        footer: str,
        button_text: str,
        sections: list,
    ) -> dict:
        """Send an interactive list menu"""
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{self.base_url}/messages",
                headers=self.headers,
                json={
                    "messaging_product": "whatsapp",
                    "recipient_type": "individual",
                    "to": to,
                    "type": "interactive",
                    "interactive": {
                        "type": "list",
                        "header": {"type": "text", "text": header},
                        "body": {"text": body},
                        "footer": {"text": footer},
                        "action": {
                            "button": button_text,
                            "sections": sections,
                        },
                    },
                },
            )
            resp.raise_for_status()
            return resp.json()

    # ── Quick Reply Buttons ───────────────────────────────────
    async def send_buttons(
        self,
        to: str,
        body: str,
        buttons: list[dict],
        header: Optional[str] = None,
        footer: Optional[str] = None,
    ) -> dict:
        """
        Send interactive reply buttons (max 3).
        buttons: [{"id": "btn_1", "title": "Yes"}, ...]
        """
        interactive: dict = {
            "type": "button",
            "body": {"text": body},
            "action": {
                "buttons": [
                    {"type": "reply", "reply": {"id": b["id"], "title": b["title"]}}
                    for b in buttons[:3]
                ]
            },
        }
        if header:
            interactive["header"] = {"type": "text", "text": header}
        if footer:
            interactive["footer"] = {"text": footer}

        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{self.base_url}/messages",
                headers=self.headers,
                json={
                    "messaging_product": "whatsapp",
                    "to": to,
                    "type": "interactive",
                    "interactive": interactive,
                },
            )
            resp.raise_for_status()
            return resp.json()

    # ── Template Messages ─────────────────────────────────────
    async def send_template(
        self,
        to: str,
        template_name: str,
        language_code: str = "en",
        components: Optional[list] = None,
    ) -> dict:
        """Send a pre-approved template message"""
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{self.base_url}/messages",
                headers=self.headers,
                json={
                    "messaging_product": "whatsapp",
                    "to": to,
                    "type": "template",
                    "template": {
                        "name": template_name,
                        "language": {"code": language_code},
                        "components": components or [],
                    },
                },
            )
            resp.raise_for_status()
            return resp.json()

    # ── Mark as Read ──────────────────────────────────────────
    async def mark_as_read(self, message_id: str) -> dict:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{self.base_url}/messages",
                headers=self.headers,
                json={
                    "messaging_product": "whatsapp",
                    "status": "read",
                    "message_id": message_id,
                },
            )
            return resp.json()

    # ── Parse Incoming Webhook ────────────────────────────────
    @staticmethod
    def parse_webhook_payload(payload: dict) -> Optional[dict]:
        """Extract message details from Meta webhook payload"""
        try:
            entry = payload["entry"][0]
            changes = entry["changes"][0]
            value = changes["value"]

            messages = value.get("messages", [])
            if not messages:
                return None

            msg = messages[0]
            contacts = value.get("contacts", [{}])
            contact = contacts[0] if contacts else {}

            result = {
                "wa_message_id": msg["id"],
                "phone_number_id": value.get("metadata", {}).get("phone_number_id"),
                "from_phone": msg["from"],
                "contact_name": contact.get("profile", {}).get("name", ""),
                "timestamp": msg.get("timestamp"),
                "message_type": msg.get("type", "text"),
                "text_body": msg.get("text", {}).get("body", ""),
                "interactive_reply": msg.get("interactive"),
                "image": msg.get("image"),
                "audio": msg.get("audio"),
                "document": msg.get("document"),
                "location": msg.get("location"),
            }
            return result
        except (KeyError, IndexError):
            return None
