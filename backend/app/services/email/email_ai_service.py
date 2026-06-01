"""
MODULE 1: AI Email Automation Engine
Full pipeline: Understanding → Knowledge Retrieval → Response Generation
"""
import json
import re
from typing import Optional
from anthropic import AsyncAnthropic
from langchain_anthropic import ChatAnthropic
from langchain_core.messages import SystemMessage, HumanMessage

from app.core.config import settings
from app.models.email import EmailIntent, EmailSentiment
from app.services.knowledge.rag_service import RAGService


# ── Language detection prompts (Tanzania-aware) ──────────────────────────
LANG_DETECTION_PROMPT = """You are a language detection expert. Detect the primary language and any code-switching.
Languages: English (en), Swahili (sw), Swanglish/code-switch (sw-mix).
Return JSON only: {"language": "en|sw|sw-mix", "confidence": 0.0-1.0}"""

EMAIL_ANALYSIS_PROMPT = """You are an expert email analyst for an African business context.
Analyze the email and return structured JSON:

{
  "intent": "support|sales_inquiry|complaint|booking|information|follow_up|spam|other",
  "sentiment": "positive|neutral|negative|urgent",
  "priority_score": 0.0-1.0,
  "is_spam": true|false,
  "is_lead": true|false,
  "confidence_score": 0.0-1.0,
  "summary": "Brief summary in English",
  "key_topics": ["topic1", "topic2"],
  "extracted_entities": {
    "name": null,
    "phone": null,
    "company": null,
    "location": null,
    "requested_service": null,
    "urgency": null
  },
  "requires_human": true|false,
  "requires_human_reason": null
}

Context: This is a Tanzanian business. Be aware of Swahili/Swanglish text."""

EMAIL_RESPONSE_PROMPT = """You are Amara, a professional AI assistant for {business_name} based in Tanzania.
Your task is to write a helpful, professional email reply.

RULES:
1. Match the language of the incoming email (English, Swahili, or Swanglish)
2. Be warm, professional, and concise
3. Use knowledge base information when available
4. If you cannot fully answer, acknowledge and promise follow-up
5. Include a professional signature
6. For Tanzanian context: be culturally appropriate, address as "Ndugu/Dear" appropriately
7. Never make up facts, prices, or policies

Business: {business_name}
Agent Name: Amara
Intent: {intent}
Sentiment: {sentiment}

Knowledge Base Context:
{knowledge_context}

Original Email:
From: {sender}
Subject: {subject}
Body: {body}

Write a complete, professional reply:"""


class EmailAIService:
    """
    Complete AI pipeline for email understanding and response generation.
    Implements:
    - Intent Detection
    - Sentiment Analysis
    - Priority Scoring
    - Language Detection
    - Spam Detection
    - Lead Detection
    - RAG-powered Response Generation
    """

    def __init__(self):
        self.client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
        self.model = settings.AI_DEFAULT_MODEL
        self.rag_service = RAGService()

    async def analyze_email(
        self,
        subject: str,
        body: str,
        sender_email: str,
        tenant_id: str,
    ) -> dict:
        """
        Full email analysis pipeline.
        Returns structured analysis dict.
        """
        # Step 1: Language detection
        lang_result = await self._detect_language(f"{subject}\n\n{body}")

        # Step 2: Full analysis
        analysis = await self._analyze_with_ai(subject, body, sender_email)

        # Step 3: Merge results
        analysis["detected_language"] = lang_result.get("language", "en")

        return analysis

    async def _detect_language(self, text: str) -> dict:
        """Detect email language — handles Swahili, English, Swanglish"""
        sample = text[:500]
        response = await self.client.messages.create(
            model=self.model,
            max_tokens=100,
            system=LANG_DETECTION_PROMPT,
            messages=[{"role": "user", "content": f"Detect language:\n{sample}"}],
        )
        try:
            return json.loads(response.content[0].text)
        except Exception:
            return {"language": "en", "confidence": 0.5}

    async def _analyze_with_ai(self, subject: str, body: str, sender: str) -> dict:
        """Analyze email for intent, sentiment, entities, etc."""
        prompt = f"Subject: {subject}\nFrom: {sender}\n\nBody:\n{body}"
        response = await self.client.messages.create(
            model=self.model,
            max_tokens=800,
            system=EMAIL_ANALYSIS_PROMPT,
            messages=[{"role": "user", "content": prompt}],
        )
        try:
            text = response.content[0].text
            # Extract JSON from response
            json_match = re.search(r'\{.*\}', text, re.DOTALL)
            if json_match:
                return json.loads(json_match.group())
        except Exception:
            pass
        return {
            "intent": "other",
            "sentiment": "neutral",
            "priority_score": 0.5,
            "is_spam": False,
            "is_lead": False,
            "confidence_score": 0.5,
            "requires_human": False,
        }

    async def generate_reply(
        self,
        subject: str,
        body: str,
        sender_email: str,
        sender_name: str,
        analysis: dict,
        knowledge_base_id: Optional[str],
        business_name: str,
        language: str = "en",
    ) -> dict:
        """
        Generate an AI-powered email reply using RAG.
        Returns the draft reply and metadata.
        """
        # Step 1: Retrieve relevant knowledge
        knowledge_context = ""
        sources = []
        if knowledge_base_id:
            query = f"{subject} {body[:300]}"
            rag_results = await self.rag_service.search(
                query=query,
                knowledge_base_id=knowledge_base_id,
                top_k=3,
                language=language,
            )
            if rag_results:
                knowledge_context = "\n\n".join([r["text"] for r in rag_results])
                sources = [r.get("source", "") for r in rag_results]

        # Step 2: Build prompt
        prompt = EMAIL_RESPONSE_PROMPT.format(
            business_name=business_name,
            intent=analysis.get("intent", "other"),
            sentiment=analysis.get("sentiment", "neutral"),
            knowledge_context=knowledge_context or "No specific knowledge base context available.",
            sender=f"{sender_name} <{sender_email}>",
            subject=subject,
            body=body,
        )

        # Step 3: Generate reply
        response = await self.client.messages.create(
            model=self.model,
            max_tokens=1200,
            messages=[{"role": "user", "content": prompt}],
        )

        reply_text = response.content[0].text
        tokens_used = response.usage.input_tokens + response.usage.output_tokens

        return {
            "draft": reply_text,
            "confidence": analysis.get("confidence_score", 0.7),
            "knowledge_sources": sources,
            "ai_model": self.model,
            "tokens_used": tokens_used,
            "requires_human_review": analysis.get("requires_human", False),
        }

    async def classify_for_routing(self, analysis: dict, confidence_threshold: float = 0.85) -> str:
        """
        Determine routing: auto_reply | awaiting_approval | escalate | ignore
        """
        if analysis.get("is_spam"):
            return "ignore"
        if analysis.get("requires_human"):
            return "escalate"
        if analysis.get("confidence_score", 0) >= confidence_threshold:
            return "auto_reply"
        return "awaiting_approval"
