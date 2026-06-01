"""
Tests for MODULE 2: WhatsApp Bot Engine
"""
import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from app.services.whatsapp.whatsapp_bot_engine import WhatsAppBotEngine, BotFlow, ESCALATION_KEYWORDS
from app.services.whatsapp.whatsapp_service import WhatsAppService


class TestWhatsAppBotEngine:

    def _make_bot(self):
        wa = AsyncMock(spec=WhatsAppService)
        rag = AsyncMock()
        ai = AsyncMock()
        ai.chat = AsyncMock(return_value="Samahani, sijui jibu lake. Je, ungependa kuzungumza na mtu?")
        return WhatsAppBotEngine(wa, rag, ai, business_name="Test Business TZ")

    def test_should_escalate_swahili(self):
        bot = self._make_bot()
        assert bot._should_escalate("nataka kuzungumza na mtu", "sw") is True
        assert bot._should_escalate("msaada wa haraka tafadhali", "sw") is True

    def test_should_escalate_english(self):
        bot = self._make_bot()
        assert bot._should_escalate("I need a human agent", "en") is True
        assert bot._should_escalate("I want to speak to a manager", "en") is True

    def test_should_not_escalate_normal(self):
        bot = self._make_bot()
        assert bot._should_escalate("Ninataka kujua bei", "sw") is False
        assert bot._should_escalate("What is the price?", "en") is False

    @pytest.mark.asyncio
    async def test_process_start_flow(self):
        bot = self._make_bot()
        conv = {"id": "conv1", "current_flow": None, "flow_state": {}, "context": {}, "detected_language": "en"}
        incoming = {"from_phone": "+255712345678", "text_body": "Hello", "contact_name": "John", "message_type": "text"}
        updated = await bot.process_message(conv, incoming)
        assert updated["current_flow"] == BotFlow.MAIN_MENU
        bot.wa.send_welcome_message.assert_called_once()

    @pytest.mark.asyncio
    async def test_process_escalation_keyword(self):
        bot = self._make_bot()
        conv = {"id": "conv1", "current_flow": BotFlow.MAIN_MENU, "flow_state": {}, "context": {}, "detected_language": "en"}
        incoming = {"from_phone": "+255712345678", "text_body": "I need a human agent", "contact_name": "Jane", "message_type": "text"}
        updated = await bot.process_message(conv, incoming)
        assert updated["status"] == "escalated"
        assert updated["current_flow"] == BotFlow.HUMAN_HANDOFF


class TestWhatsAppService:

    def test_parse_webhook_payload(self):
        payload = {
            "entry": [{
                "changes": [{
                    "value": {
                        "metadata": {"phone_number_id": "12345"},
                        "messages": [{
                            "id": "wamid.xxx",
                            "from": "255712345678",
                            "type": "text",
                            "timestamp": "1234567890",
                            "text": {"body": "Habari!"}
                        }],
                        "contacts": [{"profile": {"name": "Amina"}}]
                    }
                }]
            }]
        }
        result = WhatsAppService.parse_webhook_payload(payload)
        assert result is not None
        assert result["from_phone"] == "255712345678"
        assert result["text_body"] == "Habari!"
        assert result["contact_name"] == "Amina"
        assert result["wa_message_id"] == "wamid.xxx"

    def test_parse_invalid_webhook(self):
        result = WhatsAppService.parse_webhook_payload({"entry": []})
        assert result is None

    def test_verify_webhook_valid(self):
        import os
        with patch.dict(os.environ, {"WHATSAPP_VERIFY_TOKEN": "test_token"}):
            result = WhatsAppService.verify_webhook("subscribe", "test_token", "challenge_123")
            assert result == "challenge_123"

    def test_verify_webhook_invalid(self):
        result = WhatsAppService.verify_webhook("subscribe", "wrong_token", "challenge_123")
        assert result is None
