"""
AWA-CAS API v1 Router — All module endpoints
"""
from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth,
    tenants,
    users,
    email,
    whatsapp,
    knowledge,
    agents,
    prompts,
    analytics,
    subscriptions,
    integrations,
    webhooks,
)

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(tenants.router, prefix="/tenants", tags=["Tenants"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(email.router, prefix="/email", tags=["Email Automation"])
api_router.include_router(whatsapp.router, prefix="/whatsapp", tags=["WhatsApp Automation"])
api_router.include_router(knowledge.router, prefix="/knowledge", tags=["Knowledge Base"])
api_router.include_router(agents.router, prefix="/agents", tags=["AI Agents"])
api_router.include_router(prompts.router, prefix="/prompts", tags=["Prompt Engine"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])
api_router.include_router(subscriptions.router, prefix="/subscriptions", tags=["Billing"])
api_router.include_router(integrations.router, prefix="/integrations", tags=["Integrations"])
api_router.include_router(webhooks.router, prefix="/webhooks", tags=["Webhooks"])
