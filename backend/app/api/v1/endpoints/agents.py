"""
AI Agents Endpoints — MODULE 9: Multi-Agent System
"""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.api.v1.endpoints.auth import get_current_user
from app.models.user import User
from app.models.agent import Agent, AgentConversation, AgentMessage, AgentType, AgentStatus
from app.services.agents.multi_agent_system import MultiAgentOrchestrator

router = APIRouter()


class CreateAgentRequest(BaseModel):
    name: str
    agent_type: str
    description: Optional[str] = None
    system_prompt: Optional[str] = None
    knowledge_base_ids: list[str] = []
    persona_name: str = "Amara"
    persona_language: str = "en"
    persona_tone: str = "professional_friendly"
    temperature: float = 0.3
    channels: list[str] = ["whatsapp", "email"]


class ChatRequest(BaseModel):
    agent_id: str
    message: str
    conversation_id: Optional[str] = None
    language: str = "en"
    context: dict = {}


class ChatResponse(BaseModel):
    response: str
    agent_used: str
    confidence: float
    escalated: bool
    conversation_id: str


@router.post("/", status_code=201)
async def create_agent(
    data: CreateAgentRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new AI agent"""
    agent = Agent(
        tenant_id=current_user.tenant_id,
        name=data.name,
        agent_type=AgentType(data.agent_type),
        description=data.description,
        system_prompt=data.system_prompt,
        knowledge_base_ids=data.knowledge_base_ids,
        persona_name=data.persona_name,
        persona_language=data.persona_language,
        persona_tone=data.persona_tone,
        temperature=data.temperature,
        channels=data.channels,
        status=AgentStatus.ACTIVE,
    )
    db.add(agent)
    await db.commit()
    await db.refresh(agent)
    return {"id": str(agent.id), "name": agent.name, "type": agent.agent_type, "status": agent.status}


@router.get("/")
async def list_agents(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Agent).where(
            Agent.tenant_id == current_user.tenant_id,
            Agent.status != AgentStatus.ARCHIVED,
        )
    )
    agents = result.scalars().all()
    return [
        {"id": str(a.id), "name": a.name, "type": a.agent_type, "status": a.status,
         "persona_name": a.persona_name, "channels": a.channels}
        for a in agents
    ]


@router.post("/chat", response_model=ChatResponse)
async def chat_with_agent(
    data: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Send a message to an AI agent"""
    agent_result = await db.execute(
        select(Agent).where(
            Agent.id == data.agent_id,
            Agent.tenant_id == current_user.tenant_id,
        )
    )
    agent = agent_result.scalar_one_or_none()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")

    # Get or create conversation
    if data.conversation_id:
        conv_result = await db.execute(
            select(AgentConversation).where(AgentConversation.id == data.conversation_id)
        )
        conversation = conv_result.scalar_one_or_none()
    else:
        conversation = AgentConversation(
            tenant_id=current_user.tenant_id,
            agent_id=agent.id,
            channel="api",
            is_active=True,
        )
        db.add(conversation)
        await db.flush()

    # Process through multi-agent orchestrator
    orchestrator = MultiAgentOrchestrator(business_name="Automate With AI Tanzania")
    result = await orchestrator.process(
        message=data.message,
        language=data.language,
        context=data.context,
        knowledge_base_id=agent.knowledge_base_ids[0] if agent.knowledge_base_ids else None,
    )

    # Store messages
    user_msg = AgentMessage(
        tenant_id=current_user.tenant_id,
        conversation_id=conversation.id,
        role="user",
        content=data.message,
    )
    ai_msg = AgentMessage(
        tenant_id=current_user.tenant_id,
        conversation_id=conversation.id,
        role="assistant",
        content=result["response"],
        model_used=agent.ai_model,
        confidence=result.get("confidence"),
    )
    db.add(user_msg)
    db.add(ai_msg)

    if result.get("escalated"):
        conversation.is_escalated = True
        conversation.is_active = False

    agent.total_conversations += 1
    await db.commit()

    return ChatResponse(
        response=result["response"],
        agent_used=result.get("agent_used", agent.agent_type),
        confidence=result.get("confidence", 0.7),
        escalated=result.get("escalated", False),
        conversation_id=str(conversation.id),
    )


@router.get("/{agent_id}/conversations")
async def get_agent_conversations(
    agent_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AgentConversation).where(
            AgentConversation.agent_id == agent_id,
            AgentConversation.tenant_id == current_user.tenant_id,
        ).order_by(AgentConversation.created_at.desc()).limit(50)
    )
    convs = result.scalars().all()
    return [
        {"id": str(c.id), "channel": c.channel, "is_active": c.is_active,
         "is_escalated": c.is_escalated, "created_at": str(c.created_at)}
        for c in convs
    ]
