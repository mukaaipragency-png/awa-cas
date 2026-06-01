"""
Tests for MODULE 7: Security & Governance
"""
import pytest
from app.services.security.security_service import SecurityService


class TestSecurityService:

    def setup_method(self):
        """Need SECRET_KEY for Fernet"""
        import os
        os.environ.setdefault("SECRET_KEY", "test_secret_key_minimum_32_chars_long_!!")
        os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://test:test@localhost/test")

    def test_pii_detection_tz_phone(self):
        service = SecurityService()
        result = service.detect_pii("My number is 0712345678")
        assert result["has_pii"] is True
        assert "tz_phone" in result["pii_types"]

    def test_pii_detection_email(self):
        service = SecurityService()
        result = service.detect_pii("Email me at amina@kampuni.co.tz")
        assert result["has_pii"] is True
        assert "email" in result["pii_types"]

    def test_pii_masking(self):
        service = SecurityService()
        masked = service.mask_pii("Call 0712345678 or email test@test.com")
        assert "0712345678" not in masked
        assert "test@test.com" not in masked

    def test_no_pii_in_clean_text(self):
        service = SecurityService()
        result = service.detect_pii("I want to know more about your AI platform")
        assert result["has_pii"] is False

    def test_bias_detection(self):
        service = SecurityService()
        result = service.detect_bias("Only africans use this system")
        assert result["bias_detected"] is True

    def test_no_bias_in_clean_text(self):
        service = SecurityService()
        result = service.detect_bias("Our platform serves businesses across Tanzania")
        assert result["bias_detected"] is False

    def test_anonymize_record(self):
        service = SecurityService()
        record = {"name": "Juma", "email": "juma@test.com", "revenue": 1000}
        anon = service.anonymize_record(record)
        assert anon["name"].startswith("sha256:")
        assert anon["email"].startswith("sha256:")
        assert anon["revenue"] == 1000  # non-sensitive field preserved

    def test_rate_limit_allowed(self):
        service = SecurityService()
        result = service.check_rate_limit("tenant1", "ai_call", 500, 1000)
        assert result["allowed"] is True
        assert result["percentage"] == 50.0

    def test_rate_limit_exceeded(self):
        service = SecurityService()
        result = service.check_rate_limit("tenant1", "ai_call", 1001, 1000)
        assert result["allowed"] is False

    def test_unlimited_plan(self):
        service = SecurityService()
        result = service.check_rate_limit("tenant1", "ai_call", 999999, -1)
        assert result["allowed"] is True
        assert result["remaining"] == -1

    def test_ai_transparency_record(self):
        service = SecurityService()
        ai_response = {
            "model": "claude-sonnet-4-6",
            "confidence": 0.92,
            "sources": ["doc1.pdf"],
            "tokens": 450,
        }
        record = service.generate_ai_explanation(ai_response)
        assert record["model_used"] == "claude-sonnet-4-6"
        assert record["confidence_score"] == 0.92
        assert "disclaimer" in record


class TestDataRetention:

    def test_data_within_retention(self):
        from datetime import datetime, timedelta
        service = SecurityService()
        recent = datetime.utcnow() - timedelta(days=100)
        result = service.check_data_retention(recent, retention_days=365)
        assert result["should_delete"] is False
        assert result["days_until_deletion"] > 0

    def test_data_past_retention(self):
        from datetime import datetime, timedelta
        service = SecurityService()
        old = datetime.utcnow() - timedelta(days=400)
        result = service.check_data_retention(old, retention_days=365)
        assert result["should_delete"] is True
        assert result["days_until_deletion"] == 0
