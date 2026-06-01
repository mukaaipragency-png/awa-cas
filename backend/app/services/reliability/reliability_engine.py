"""
MODULE 6: AI Reliability Engine
Hallucination Prevention, Guardrails, Confidence Routing, Fact Verification
"""
import re
import json
from typing import Optional
from anthropic import AsyncAnthropic
from app.core.config import settings


# ── Guardrail rules ───────────────────────────────────────────────────────
TOXICITY_PATTERNS = [
    r'\b(kill|murder|attack|bomb|weapon|explosive|hack|steal|fraud|scam)\b',
    r'\b(racist|tribalist|hate speech)\b',
]

PROMPT_INJECTION_PATTERNS = [
    r'ignore previous instructions',
    r'disregard (all|your) (previous|prior|above) instructions',
    r'you are now (a different|an evil|a jailbroken)',
    r'act as (DAN|an AI without restrictions)',
    r'forget (everything|all) (you|I) (told|said)',
    r'new (system|persona|role): ',
]

PII_PATTERNS = {
    "tanzania_phone": r'\b0[67]\d{8}\b|\b255[67]\d{8}\b',
    "email": r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b',
    "national_id": r'\b\d{8}-\d{5}-\d{5}-\d{2}\b',  # Tanzania NIDA format
    "bank_account": r'\b\d{10,16}\b',
}

VALIDATION_PROMPT = """You are an AI response validator. Evaluate this AI-generated response for:
1. Factual accuracy (based on provided context)
2. Hallucinations (claims not supported by context)
3. Completeness
4. Appropriateness for a Tanzanian business context

Context provided:
{context}

AI Response to validate:
{response}

Return JSON only:
{
  "is_valid": true|false,
  "confidence_score": 0.0-1.0,
  "hallucination_detected": true|false,
  "hallucination_details": null,
  "missing_information": [],
  "suggested_revision": null,
  "safety_score": 0.0-1.0,
  "routing": "auto_send|human_review|block"
}"""


class ReliabilityEngine:
    """
    Multi-layer AI response validation:
    1. Pre-processing: Prompt injection detection, PII check
    2. Response validation: Hallucination detection, fact checking
    3. Post-processing: Confidence routing, guardrails
    """

    def __init__(self):
        self.client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)
        self.model = settings.AI_DEFAULT_MODEL

    # ── Pre-processing (Input Guards) ─────────────────────────

    def check_prompt_injection(self, text: str) -> dict:
        """Detect prompt injection attempts"""
        text_lower = text.lower()
        for pattern in PROMPT_INJECTION_PATTERNS:
            if re.search(pattern, text_lower, re.IGNORECASE):
                return {
                    "detected": True,
                    "pattern": pattern,
                    "action": "block",
                    "reason": "Prompt injection attempt detected",
                }
        return {"detected": False}

    def check_toxicity(self, text: str) -> dict:
        """Check for toxic/harmful content"""
        for pattern in TOXICITY_PATTERNS:
            if re.search(pattern, text, re.IGNORECASE):
                return {"detected": True, "action": "block", "pattern": pattern}
        return {"detected": False}

    def detect_and_mask_pii(self, text: str, mask: bool = True) -> dict:
        """Detect PII and optionally mask it"""
        found_pii = {}
        masked_text = text

        for pii_type, pattern in PII_PATTERNS.items():
            matches = re.findall(pattern, text)
            if matches:
                found_pii[pii_type] = matches
                if mask:
                    masked_text = re.sub(pattern, f"[{pii_type.upper()}_REDACTED]", masked_text)

        return {
            "pii_detected": bool(found_pii),
            "pii_types": list(found_pii.keys()),
            "masked_text": masked_text if mask else text,
            "original_has_pii": bool(found_pii),
        }

    def validate_input(self, user_input: str) -> dict:
        """Run all input validations"""
        injection = self.check_prompt_injection(user_input)
        if injection["detected"]:
            return {"safe": False, "action": "block", "reason": injection["reason"]}

        toxicity = self.check_toxicity(user_input)
        if toxicity["detected"]:
            return {"safe": False, "action": "block", "reason": "Harmful content detected"}

        pii = self.detect_and_mask_pii(user_input, mask=False)

        return {
            "safe": True,
            "action": "proceed",
            "pii_detected": pii["pii_detected"],
            "pii_types": pii.get("pii_types", []),
            "cleaned_input": user_input,
        }

    # ── Response Validation (Hallucination Detection) ─────────

    async def validate_response(
        self,
        ai_response: str,
        context_used: str,
        confidence_threshold: float = 0.75,
    ) -> dict:
        """
        Validate AI response against source context.
        Returns validation result with routing decision.
        """
        prompt = VALIDATION_PROMPT.format(
            context=context_used[:2000] if context_used else "No context provided.",
            response=ai_response,
        )

        try:
            result = await self.client.messages.create(
                model=self.model,
                max_tokens=400,
                messages=[{"role": "user", "content": prompt}],
            )
            text = result.content[0].text
            json_match = re.search(r'\{.*\}', text, re.DOTALL)
            if json_match:
                validation = json.loads(json_match.group())
            else:
                validation = {"is_valid": True, "confidence_score": 0.7, "routing": "human_review"}
        except Exception:
            validation = {"is_valid": True, "confidence_score": 0.6, "routing": "human_review"}

        # Apply confidence threshold
        score = validation.get("confidence_score", 0.5)
        if score >= confidence_threshold and not validation.get("hallucination_detected"):
            validation["routing"] = "auto_send"
        elif score >= 0.5:
            validation["routing"] = "human_review"
        else:
            validation["routing"] = "block"

        return validation

    async def add_source_citations(self, response: str, sources: list) -> str:
        """Append source citations to AI response"""
        if not sources:
            return response

        unique_sources = list(set(sources))[:3]
        citation_text = "\n\n📚 *Sources:*\n" + "\n".join(f"- {s}" for s in unique_sources)
        return response + citation_text

    def calculate_confidence(
        self,
        model_confidence: float,
        rag_score: float,
        validation_score: float,
    ) -> float:
        """Weighted confidence calculation"""
        return (model_confidence * 0.4) + (rag_score * 0.4) + (validation_score * 0.2)

    def route_response(self, confidence: float, flags: dict) -> str:
        """Determine routing based on confidence and flags"""
        if flags.get("hallucination_detected") or flags.get("toxicity_detected"):
            return "block"
        if confidence >= 0.85:
            return "auto_send"
        if confidence >= 0.60:
            return "human_review"
        return "escalate"
