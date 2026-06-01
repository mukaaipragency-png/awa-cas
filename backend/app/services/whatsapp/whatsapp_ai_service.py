"""
WhatsApp AI Service — Contextual AI responses for WhatsApp
"""
from typing import Optional
from anthropic import AsyncAnthropic
from app.core.config import settings
from app.services.knowledge.rag_service import RAGService

WHATSAPP_SYSTEM_PROMPT = """You are Amara, a friendly AI assistant for {business_name} based in Tanzania.

RULES:
1. Keep responses SHORT (max 3 sentences or a short list) — WhatsApp is not email
2. Use emojis sparingly but naturally
3. Match the user's language: Swahili, English, or Swanglish (code-switching)
4. Be warm, friendly, and helpful — Tanzania business culture
5. If you don't know, say so and offer to connect to a human
6. Never make up prices, dates, or business policies
7. For greetings in Swahili: use "Karibu!", "Habari?", "Asante!"
8. Keep formatting WhatsApp-friendly: use *bold* for emphasis, bullet points with -

Context from knowledge base:
{context}

Previous conversation context:
{history}"""


class WhatsAppAIService:
    def __init__(self, business_name: str = "Automate With AI Tanzania"):
        self.client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
        self.model = settings.AI_DEFAULT_MODEL
        self.business_name = business_name
        self.rag = RAGService()

    async def chat(
        self,
        message: str,
        language: str,
        knowledge_base_id: Optional[str],
        conversation_context: dict,
    ) -> str:
        """Generate a WhatsApp chat response"""
        # Get knowledge context
        kb_context = ""
        if knowledge_base_id:
            results = await self.rag.search(message, knowledge_base_id, top_k=2, language=language)
            if results:
                kb_context = "\n".join([r["text"][:300] for r in results])

        # Build history snippet
        history = ""
        if conversation_context.get("name"):
            history = f"Customer name: {conversation_context['name']}"

        system = WHATSAPP_SYSTEM_PROMPT.format(
            business_name=self.business_name,
            context=kb_context or "No specific context.",
            history=history or "New conversation.",
        )

        response = await self.client.messages.create(
            model=self.model,
            max_tokens=300,
            system=system,
            messages=[{"role": "user", "content": message}],
        )
        return response.content[0].text

    async def answer_faq(self, topic: str, language: str) -> str:
        """Answer FAQ without knowledge base"""
        prompts = {
            "sw": f"Jibu swali hili kwa Kiswahili kwa ufupi: {topic}",
            "en": f"Answer this briefly in English: {topic}",
        }
        prompt = prompts.get(language, prompts["en"])
        response = await self.client.messages.create(
            model=self.model,
            max_tokens=200,
            messages=[{"role": "user", "content": prompt}],
        )
        return response.content[0].text

    async def qualify_lead(self, conversation_data: dict, language: str) -> dict:
        """Score and qualify a lead based on collected data"""
        prompt = f"""Based on this WhatsApp conversation data, qualify this lead for a Tanzanian business.
        Data: {conversation_data}
        Return JSON: {{"score": 0-100, "stage": "new|engaged|qualified|hot", "reason": "brief reason", "next_action": "recommended action"}}
        Language: {language}"""

        import json, re
        response = await self.client.messages.create(
            model=self.model,
            max_tokens=200,
            messages=[{"role": "user", "content": prompt}],
        )
        try:
            text = response.content[0].text
            match = re.search(r'\{.*\}', text, re.DOTALL)
            return json.loads(match.group()) if match else {"score": 50, "stage": "engaged"}
        except Exception:
            return {"score": 50, "stage": "engaged", "reason": "Auto-scored"}
