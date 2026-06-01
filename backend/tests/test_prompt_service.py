"""
Tests for MODULE 5: Prompt Engineering Engine
"""
import pytest
from app.services.prompt.prompt_service import PromptService


class TestPromptService:

    def setup_method(self):
        import os
        os.environ.setdefault("ANTHROPIC_API_KEY", "test")
        os.environ.setdefault("SECRET_KEY", "test_secret_key_minimum_32_chars_long_!!")
        os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://test:test@localhost/test")

    @pytest.mark.asyncio
    async def test_render_simple_variables(self):
        service = PromptService()
        template = "Hello {name}, welcome to {business}!"
        rendered = await service.render_prompt(template, {"name": "Juma", "business": "AWA-CAS"})
        assert "Juma" in rendered
        assert "AWA-CAS" in rendered

    @pytest.mark.asyncio
    async def test_render_double_brace_variables(self):
        service = PromptService()
        template = "Hello {{name}}, you work at {{company}}."
        rendered = await service.render_prompt(template, {"name": "Amina", "company": "Kampuni"})
        assert "Amina" in rendered
        assert "Kampuni" in rendered

    @pytest.mark.asyncio
    async def test_cot_appended(self):
        service = PromptService()
        template = "Answer this question: {question}"
        rendered = await service.render_prompt(
            template, {"question": "What is AI?"}, cot_enabled=True
        )
        assert "step" in rendered.lower() or "think" in rendered.lower()

    @pytest.mark.asyncio
    async def test_few_shot_examples_added(self):
        service = PromptService()
        template = "Respond to the customer."
        rendered = await service.render_prompt(
            template, {}, few_shot_key="customer_support_sw"
        )
        assert "Karibu" in rendered or "Input" in rendered

    @pytest.mark.asyncio
    async def test_react_framework_added(self):
        service = PromptService()
        template = "Answer the user's question."
        rendered = await service.render_prompt(
            template, {}, react_enabled=True
        )
        assert "Thought" in rendered
        assert "Action" in rendered

    def test_persona_prompt_swahili(self):
        service = PromptService()
        prompt = service.build_persona_prompt(
            persona_name="Amara",
            persona_role="customer support specialist",
            business_name="Kampuni ya Test",
            language="sw",
        )
        assert "Amara" in prompt
        assert "Kampuni ya Test" in prompt
        assert "Kiswahili" in prompt

    def test_persona_prompt_english(self):
        service = PromptService()
        prompt = service.build_persona_prompt(
            persona_name="Juma",
            persona_role="sales agent",
            business_name="Test Company",
            language="en",
        )
        assert "Juma" in prompt
        assert "English" in prompt

    def test_tanzania_template_library(self):
        service = PromptService()
        templates = service.TANZANIA_TEMPLATES
        assert "welcome_sw" in templates
        assert "faq_response_sw" in templates
        assert "appointment_confirmation_sw" in templates
        assert "lead_followup_en" in templates
        # Check Swahili content in welcome
        assert "Karibu" in templates["welcome_sw"]["content"]
