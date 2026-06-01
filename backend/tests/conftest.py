"""Test configuration and fixtures"""
import pytest
import asyncio
from unittest.mock import AsyncMock, MagicMock
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"


@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest.fixture
def mock_anthropic():
    with MagicMock() as mock:
        mock.messages.create = AsyncMock(return_value=MagicMock(
            content=[MagicMock(text='{"intent": "support", "sentiment": "neutral", "confidence_score": 0.85, "is_spam": false, "is_lead": false, "requires_human": false, "priority_score": 0.5}')],
            usage=MagicMock(input_tokens=100, output_tokens=200)
        ))
        yield mock


@pytest.fixture
def sample_email():
    return {
        "subject": "Nataka kujua bei ya mafunzo",
        "body": "Habari, mimi ni Amina kutoka Dar es Salaam. Ninataka kujua bei ya mafunzo ya AI automation. Asante.",
        "sender_email": "amina@example.co.tz",
        "sender_name": "Amina Hassan",
    }


@pytest.fixture
def sample_whatsapp_webhook():
    return {
        "entry": [{
            "changes": [{
                "value": {
                    "metadata": {"phone_number_id": "test_phone_id"},
                    "messages": [{
                        "id": "wamid.test",
                        "from": "255712345678",
                        "type": "text",
                        "timestamp": "1234567890",
                        "text": {"body": "Habari! Ninahitaji msaada."}
                    }],
                    "contacts": [{"profile": {"name": "John Doe"}}]
                }
            }]
        }]
    }
