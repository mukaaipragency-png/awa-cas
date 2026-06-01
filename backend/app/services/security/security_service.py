"""
MODULE 7: Security & Governance Service
Data governance, encryption, GDPR, audit logs, bias detection
"""
import re
import hashlib
import hmac
import base64
from datetime import datetime
from typing import Optional
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from app.core.config import settings


# ── Tanzania-specific PII patterns ───────────────────────────────────────
PII_PATTERNS = {
    "tz_phone":      r'\b(?:0|255|\+255)[67]\d{8}\b',
    "email":         r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b',
    "tz_nida":       r'\b\d{8}-\d{5}-\d{5}-\d{2}\b',
    "tz_passport":   r'\b[A-Z]{2}\d{7}\b',
    "bank_account":  r'\b\d{10,16}\b',
    "mpesa_number":  r'\b(?:M-Pesa|Mpesa|MPESA)[\s:]\s*\d+\b',
    "name_pattern":  r'\b(?:Ndugu|Dear|Mr|Mrs|Ms|Dr)\s+[A-Z][a-z]+\b',
}

BIAS_INDICATORS = [
    r'\b(?:tribe|tribal|uganga|uchawi)\b',
    r'\b(?:poor|rich|slum)\s+(?:area|people)\b',
    r'\b(?:only|always)\s+(?:africans|tanzanians|blacks)\b',
]


def _derive_key(master_key: str, salt: bytes) -> bytes:
    """Derive encryption key from master key"""
    kdf = PBKDF2HMAC(
        algorithm=hashes.SHA256(),
        length=32,
        salt=salt,
        iterations=100000,
    )
    return base64.urlsafe_b64encode(kdf.derive(master_key.encode()))


class SecurityService:
    """
    Enterprise security and governance layer.
    Handles: encryption, PII masking, GDPR, audit, bias detection
    """

    def __init__(self):
        # Initialize Fernet encryption with key derived from SECRET_KEY
        salt = b"awa_cas_salt_2025"
        key = _derive_key(settings.SECRET_KEY, salt)
        self._fernet = Fernet(key)

    # ── Encryption ────────────────────────────────────────────

    def encrypt_field(self, value: str) -> str:
        """Encrypt a sensitive field (tokens, API keys, PII)"""
        if not value:
            return value
        encrypted = self._fernet.encrypt(value.encode())
        return encrypted.decode()

    def decrypt_field(self, encrypted_value: str) -> str:
        """Decrypt an encrypted field"""
        if not encrypted_value:
            return encrypted_value
        try:
            decrypted = self._fernet.decrypt(encrypted_value.encode())
            return decrypted.decode()
        except Exception:
            return encrypted_value  # Return as-is if decryption fails

    # ── PII Detection & Masking ───────────────────────────────

    def detect_pii(self, text: str) -> dict:
        """Detect PII in text"""
        found = {}
        for pii_type, pattern in PII_PATTERNS.items():
            matches = re.findall(pattern, text, re.IGNORECASE)
            if matches:
                found[pii_type] = matches
        return {
            "has_pii": bool(found),
            "pii_types": list(found.keys()),
            "pii_count": sum(len(v) for v in found.values()),
        }

    def mask_pii(self, text: str, replacement_style: str = "redact") -> str:
        """Mask PII in text"""
        result = text
        for pii_type, pattern in PII_PATTERNS.items():
            if replacement_style == "redact":
                replacement = f"[{pii_type.upper()}_REDACTED]"
            elif replacement_style == "partial":
                # Show first and last char: +255*****78
                def partial_mask(m: re.Match) -> str:
                    v = m.group()
                    if len(v) > 4:
                        return v[:2] + "*" * (len(v) - 4) + v[-2:]
                    return "****"
                result = re.sub(pattern, partial_mask, result, flags=re.IGNORECASE)
                continue
            else:
                replacement = "***"
            result = re.sub(pattern, replacement, result, flags=re.IGNORECASE)
        return result

    def anonymize_record(self, record: dict) -> dict:
        """Anonymize a data record for GDPR compliance"""
        sensitive_fields = {"email", "phone", "full_name", "name", "id_number",
                           "access_token", "refresh_token", "password"}
        anonymized = {}
        for key, value in record.items():
            if key in sensitive_fields and isinstance(value, str) and value:
                anonymized[key] = self._hash_value(value)
            else:
                anonymized[key] = value
        return anonymized

    def _hash_value(self, value: str) -> str:
        """One-way hash a value (for anonymization, not encryption)"""
        return "sha256:" + hashlib.sha256(value.encode()).hexdigest()[:16]

    # ── Bias Detection ────────────────────────────────────────

    def detect_bias(self, text: str) -> dict:
        """Detect potentially biased language"""
        found = []
        for pattern in BIAS_INDICATORS:
            matches = re.findall(pattern, text, re.IGNORECASE)
            if matches:
                found.extend(matches)
        return {
            "bias_detected": bool(found),
            "indicators": found,
            "severity": "high" if len(found) > 2 else "low" if found else "none",
        }

    # ── Data Governance ───────────────────────────────────────

    def check_data_retention(self, created_at: datetime, retention_days: int = 365) -> dict:
        """Check if data should be retained or deleted (GDPR)"""
        age = (datetime.utcnow() - created_at).days
        should_delete = age > retention_days
        return {
            "age_days": age,
            "retention_days": retention_days,
            "should_delete": should_delete,
            "days_until_deletion": max(0, retention_days - age),
        }

    def generate_consent_record(
        self,
        user_id: str,
        consent_type: str,
        ip_address: str,
        user_agent: str,
    ) -> dict:
        """Generate a GDPR consent record"""
        return {
            "user_id": user_id,
            "consent_type": consent_type,
            "consented": True,
            "timestamp": datetime.utcnow().isoformat(),
            "ip_address": self.mask_pii(ip_address),
            "user_agent": user_agent[:100],
            "version": "1.0",
            "legal_basis": "legitimate_interests",
        }

    # ── Webhook Signature Verification ───────────────────────

    def verify_webhook_signature(
        self,
        payload: bytes,
        signature: str,
        secret: str,
        algorithm: str = "sha256",
    ) -> bool:
        """Verify HMAC webhook signature (Meta, Stripe, etc.)"""
        try:
            expected = hmac.new(
                secret.encode(),
                payload,
                digestmod=hashlib.sha256 if algorithm == "sha256" else hashlib.sha1,
            ).hexdigest()
            received = signature.removeprefix(f"sha{algorithm.replace('sha', '')}=").removeprefix("sha256=")
            return hmac.compare_digest(expected, received)
        except Exception:
            return False

    # ── AI Transparency ───────────────────────────────────────

    def generate_ai_explanation(self, ai_response: dict) -> dict:
        """Generate AI transparency record"""
        return {
            "model_used": ai_response.get("model", "unknown"),
            "confidence_score": ai_response.get("confidence", 0),
            "knowledge_sources": ai_response.get("sources", []),
            "was_validated": ai_response.get("validated", False),
            "requires_human_review": ai_response.get("requires_human", False),
            "routing_decision": ai_response.get("routing", "auto"),
            "tokens_used": ai_response.get("tokens", 0),
            "generated_at": datetime.utcnow().isoformat(),
            "disclaimer": "This response was generated by AI. For critical decisions, please verify with a human.",
        }

    # ── Rate Limiting Helpers ─────────────────────────────────

    def check_rate_limit(
        self,
        tenant_id: str,
        action: str,
        current_count: int,
        plan_limit: int,
    ) -> dict:
        """Check if a tenant has exceeded their rate limit"""
        percentage = (current_count / plan_limit * 100) if plan_limit > 0 else 0
        return {
            "allowed": plan_limit < 0 or current_count < plan_limit,
            "current": current_count,
            "limit": plan_limit,
            "percentage": round(percentage, 1),
            "remaining": max(0, plan_limit - current_count) if plan_limit >= 0 else -1,
            "warning": percentage > 80,
        }


# Singleton
security_service = SecurityService()
