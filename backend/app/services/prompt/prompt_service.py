"""
MODULE 5: Prompt Engineering Engine
Centralized prompt management with versioning, analytics, and rendering.
Implements: Chain of Thought, ReAct, Few-Shot, Persona Prompting
"""
import re
from typing import Optional
from anthropic import AsyncAnthropic
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from app.core.config import settings
from app.models.prompt import PromptTemplate, PromptVersion


# ── Prompt Frameworks ─────────────────────────────────────────────────────

CHAIN_OF_THOUGHT_SUFFIX = """
Think step-by-step before answering:
1. Understand the request
2. Identify relevant information
3. Consider the best approach
4. Generate a clear, accurate response
5. Review for completeness

Your thinking:"""

REACT_FRAMEWORK = """You are an AI assistant using the ReAct (Reasoning + Action) framework.
For each query:
Thought: [Your reasoning about the problem]
Action: [What you will do - search_knowledge/generate/escalate/answer]
Observation: [What you found or know]
Final Answer: [Your response to the user]"""

FEW_SHOT_EXAMPLES = {
    "customer_support_sw": [
        {
            "input": "Habari, ninahitaji msaada na akaunti yangu",
            "output": "Karibu! Ninafurahi kukusaidia na akaunti yako. Tafadhali niambie tatizo lako ili nikusaidie vizuri.",
        },
        {
            "input": "Sistawi kutumia programu yako",
            "output": "Samahani kusikia hilo! Hebu tujaribu kutatua tatizo hili pamoja. Je, unaweza kunieleza zaidi kuhusu tatizo unalokutana nalo?",
        },
    ],
    "lead_qualification_en": [
        {
            "input": "I'm interested in your AI platform",
            "output": "That's great to hear! To help me understand how we can best serve you, could you tell me a bit about your company and what challenges you're looking to solve?",
        },
    ],
    "sales_sw": [
        {
            "input": "Bei yenu ni ngapi?",
            "output": "Asante kwa swali zuri! Bei zetu zinaanzia TZS 75,000/mwezi kwa mpango wa Starter. Ningependa kukuelewa mahitaji yako kwanza ili nipendekeze mpango unaofaa zaidi. Je, shirika lako lina wafanyakazi wangapi?",
        },
    ],
}


class PromptService:
    """
    Centralized Prompt Engineering and Management Service.
    - Renders prompts with variable substitution
    - Applies CoT, ReAct, Few-Shot frameworks
    - Tracks usage and quality metrics
    - Version-controlled prompt library
    """

    def __init__(self):
        self.client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)

    async def render_prompt(
        self,
        template_content: str,
        variables: dict,
        cot_enabled: bool = False,
        react_enabled: bool = False,
        few_shot_key: Optional[str] = None,
        language: str = "en",
    ) -> str:
        """
        Render a prompt template with variable substitution and framework additions.
        """
        # Step 1: Variable substitution ({{var}} and {var} formats)
        rendered = template_content
        for key, value in variables.items():
            rendered = rendered.replace(f"{{{{{key}}}}}", str(value))
            rendered = rendered.replace(f"{{{key}}}", str(value))

        # Step 2: Add Few-Shot examples
        if few_shot_key and few_shot_key in FEW_SHOT_EXAMPLES:
            examples = FEW_SHOT_EXAMPLES[few_shot_key]
            examples_text = "\n\nExamples:\n" + "\n".join(
                f"Input: {ex['input']}\nOutput: {ex['output']}" for ex in examples
            )
            rendered = examples_text + "\n\n" + rendered

        # Step 3: Add ReAct framework
        if react_enabled:
            rendered = REACT_FRAMEWORK + "\n\n" + rendered

        # Step 4: Add CoT instructions
        if cot_enabled:
            rendered += CHAIN_OF_THOUGHT_SUFFIX

        return rendered

    async def execute_prompt(
        self,
        system_prompt: str,
        user_message: str,
        model: Optional[str] = None,
        max_tokens: int = 1024,
        temperature: float = 0.3,
    ) -> dict:
        """Execute a rendered prompt and return response with metadata"""
        model = model or settings.AI_DEFAULT_MODEL

        response = await self.client.messages.create(
            model=model,
            max_tokens=max_tokens,
            system=system_prompt,
            messages=[{"role": "user", "content": user_message}],
        )

        return {
            "content": response.content[0].text,
            "model": model,
            "input_tokens": response.usage.input_tokens,
            "output_tokens": response.usage.output_tokens,
            "total_tokens": response.usage.input_tokens + response.usage.output_tokens,
        }

    async def test_prompt(
        self,
        template_content: str,
        test_inputs: list[dict],
        model: Optional[str] = None,
    ) -> list[dict]:
        """Test a prompt template with multiple inputs"""
        results = []
        for test in test_inputs:
            rendered = await self.render_prompt(
                template_content,
                variables=test.get("variables", {}),
                cot_enabled=test.get("cot_enabled", False),
            )
            response = await self.execute_prompt(
                system_prompt=rendered,
                user_message=test.get("message", "Hello"),
                model=model,
            )
            results.append({
                "input": test,
                "rendered_prompt_preview": rendered[:200] + "..." if len(rendered) > 200 else rendered,
                "output": response["content"],
                "tokens": response["total_tokens"],
            })
        return results

    async def calculate_quality_score(
        self,
        prompt: str,
        response: str,
        expected_criteria: list[str],
    ) -> float:
        """Use AI to score response quality 0.0-1.0"""
        criteria_str = "\n".join(f"- {c}" for c in expected_criteria)
        scoring_prompt = f"""Evaluate this AI response against the criteria.
Return a JSON with: {{"score": 0.0-1.0, "feedback": "brief feedback"}}

Criteria:
{criteria_str}

Prompt preview: {prompt[:300]}

Response to evaluate: {response[:500]}"""

        try:
            result = await self.client.messages.create(
                model=settings.AI_DEFAULT_MODEL,
                max_tokens=150,
                messages=[{"role": "user", "content": scoring_prompt}],
            )
            import json
            data = json.loads(re.search(r'\{.*\}', result.content[0].text, re.DOTALL).group())
            return float(data.get("score", 0.7))
        except Exception:
            return 0.7

    def build_persona_prompt(
        self,
        persona_name: str,
        persona_role: str,
        business_name: str,
        language: str,
        additional_context: str = "",
    ) -> str:
        """Build a persona-based system prompt"""
        lang_instruction = {
            "sw": "Jibu kwa Kiswahili. Unaweza kutumia Kingereza kidogo kama lazima.",
            "en": "Respond in English. Be professional and helpful.",
            "sw-mix": "Jibu kwa Kiswahili au Kingereza au mchanganyiko (Swanglish). Match the customer's language.",
        }.get(language, "Respond in English.")

        return f"""You are {persona_name}, {persona_role} at {business_name} — a Tanzanian company.

LANGUAGE: {lang_instruction}

CORE VALUES:
- Be warm, professional, and helpful
- Represent {business_name} with pride
- Provide accurate, helpful information
- Escalate when you cannot help effectively
- Never invent information you don't have

{f"CONTEXT: {additional_context}" if additional_context else ""}

Remember: You are {persona_name}, serving customers of {business_name} in Tanzania."""

    # ── Tanzania-Specific Prompt Library ─────────────────────────────────

    TANZANIA_TEMPLATES = {
        "welcome_sw": {
            "name": "Welcome Message (Swahili)",
            "content": """Karibu {business_name}! 🎉

Mimi ni {agent_name}, msaidizi wako wa AI.

Ninaweza kukusaidia na:
• 📋 Maswali kuhusu huduma zetu
• 📅 Kupanga mikutano
• 💰 Bei na vipengele
• 🛠️ Msaada wa kiufundi

Niambie, unajibuhusisha na nini leo?""",
        },
        "faq_response_sw": {
            "name": "FAQ Response (Swahili)",
            "content": """Wewe ni msaidizi wa AI wa {business_name} Tanzania.
Jibu maswali kwa Kiswahili au Kingereza kulingana na mteja.

Maarifa yaliyopo:
{knowledge_context}

Swali la mteja: {question}

Jibu kwa ufupi na usahihi. Kama hujui, sema hivyo.""",
        },
        "appointment_confirmation_sw": {
            "name": "Appointment Confirmation (Swahili)",
            "content": """Miadi imepangwa! ✅

Ndugu {name},

Miadi yako imepangwa kwa mafanikio:
📅 Tarehe: {date}
⏰ Saa: {time} (EAT - Saa za Tanzania)
📍 Mahali: {location}
👤 Kukutana na: {agent_name}

Utakayohitaji: {requirements}

📱 Kwa mabadiliko, wasiliana: {phone}

Asante kwa kuchagua {business_name}!""",
        },
        "lead_followup_en": {
            "name": "Lead Follow-up (English)",
            "content": """You are {agent_name} from {business_name}.
Write a personalized follow-up email for a lead.

Lead Details:
- Name: {lead_name}
- Company: {company}
- Interest: {interest}
- Previous interaction: {previous_context}

Write a warm, professional follow-up that:
1. References their specific interest
2. Offers clear next steps
3. Provides value (tip, resource, or insight)
4. Has a clear CTA

Keep it under 150 words.""",
        },
    }
