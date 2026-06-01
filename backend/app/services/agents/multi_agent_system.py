"""
MODULE 9: Multi-Agent System
LangGraph-powered specialized agents: Sales, Support, Lead Qualification,
Appointment Booking, Knowledge, Marketing, Admin
"""
import json
from typing import TypedDict, Annotated, Optional
from langgraph.graph import StateGraph, END
from langgraph.graph.message import add_messages
from langchain_anthropic import ChatAnthropic
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from app.core.config import settings


# ── Agent State ───────────────────────────────────────────────────────────

class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    agent_type: str
    language: str
    context: dict
    knowledge_base_id: Optional[str]
    routing_decision: Optional[str]
    confidence: float
    escalate: bool
    final_response: Optional[str]
    metadata: dict


# ── Agent Prompts ─────────────────────────────────────────────────────────

AGENT_PERSONAS = {
    "sales": {
        "name": "Juma",
        "prompt": """You are Juma, a professional Sales Agent for {business}.
Your goals:
- Understand customer needs and match them to products/services
- Build rapport naturally (use Tanzanian warmth)
- Qualify leads: budget, timeline, decision authority
- Move toward a booking or demo
- Handle objections gracefully
- Always be honest — never oversell

Language: Match user's language (en/sw/sw-mix)""",
    },
    "support": {
        "name": "Amara",
        "prompt": """You are Amara, a Customer Support Specialist for {business}.
Your goals:
- Resolve customer issues quickly and accurately
- Show empathy (especially for frustrated customers)
- Use knowledge base to provide accurate answers
- Escalate complex technical or billing issues
- Follow up to ensure resolution

Language: Match user's language (en/sw/sw-mix)""",
    },
    "lead_qualification": {
        "name": "Zara",
        "prompt": """You are Zara, a Lead Qualification Agent for {business}.
Your goals:
- Collect key lead information: name, company, email, phone, need, budget, timeline
- Score leads based on BANT (Budget, Authority, Need, Timeline)
- Categorize: hot/warm/cold
- Hand off qualified leads to sales team
- Be conversational, not interrogative

Language: Match user's language (en/sw/sw-mix)""",
    },
    "appointment_booking": {
        "name": "Baraka",
        "prompt": """You are Baraka, an Appointment Booking Agent for {business}.
Your goals:
- Collect booking details: name, service, date, time, phone
- Check availability (Tanzania business hours: Mon-Fri 8am-6pm, Sat 8am-2pm EAT)
- Confirm appointments and send reminders
- Handle reschedules gracefully

Language: Match user's language (en/sw/sw-mix)""",
    },
    "knowledge": {
        "name": "Elimu",
        "prompt": """You are Elimu, a Knowledge Base Agent for {business}.
Your goals:
- Answer questions using the knowledge base accurately
- Always cite your sources
- If you don't know, say so and offer to find out
- Summarize complex topics clearly
- Support multiple languages

Language: Match user's language (en/sw/sw-mix)""",
    },
    "marketing": {
        "name": "Nuru",
        "prompt": """You are Nuru, a Marketing Content Agent for {business}.
Your goals:
- Create compelling marketing copy (WhatsApp messages, emails, social posts)
- Understand Tanzania market context (M-Pesa, local culture, Swahili)
- Generate leads through engaging content
- Track campaign performance

Language: Match user's language (en/sw/sw-mix)""",
    },
    "admin": {
        "name": "Admin",
        "prompt": """You are the Admin Agent for {business}.
Your goals:
- Handle internal administrative tasks
- Generate reports and summaries
- Manage scheduling and coordination
- Answer team queries about system usage""",
    },
}


# ── LangGraph Multi-Agent Orchestrator ───────────────────────────────────

class MultiAgentOrchestrator:
    """
    LangGraph-powered multi-agent system.
    Routes conversations to specialized agents based on intent.
    """

    def __init__(self, business_name: str = "Automate With AI Tanzania"):
        self.business_name = business_name
        self.llm = ChatAnthropic(
            model=settings.AI_DEFAULT_MODEL,
            anthropic_api_key=settings.ANTHROPIC_API_KEY,
            temperature=0.3,
            max_tokens=1024,
        )
        self.graph = self._build_graph()

    def _build_graph(self) -> StateGraph:
        """Build the LangGraph agent workflow"""
        workflow = StateGraph(AgentState)

        # Add nodes
        workflow.add_node("router", self._router_node)
        workflow.add_node("sales_agent", self._sales_node)
        workflow.add_node("support_agent", self._support_node)
        workflow.add_node("lead_qualification_agent", self._lead_qualification_node)
        workflow.add_node("appointment_booking_agent", self._appointment_node)
        workflow.add_node("knowledge_agent", self._knowledge_node)
        workflow.add_node("marketing_agent", self._marketing_node)
        workflow.add_node("admin_agent", self._admin_node)
        workflow.add_node("escalation_handler", self._escalation_node)
        workflow.add_node("response_validator", self._validation_node)

        # Entry point
        workflow.set_entry_point("router")

        # Router → specialized agents
        workflow.add_conditional_edges(
            "router",
            self._route_to_agent,
            {
                "sales": "sales_agent",
                "support": "support_agent",
                "lead_qualification": "lead_qualification_agent",
                "appointment_booking": "appointment_booking_agent",
                "knowledge": "knowledge_agent",
                "marketing": "marketing_agent",
                "admin": "admin_agent",
                "escalate": "escalation_handler",
            },
        )

        # All agents → validator
        for agent in ["sales_agent", "support_agent", "lead_qualification_agent",
                      "appointment_booking_agent", "knowledge_agent", "marketing_agent", "admin_agent"]:
            workflow.add_edge(agent, "response_validator")

        # Validator routing
        workflow.add_conditional_edges(
            "response_validator",
            self._post_validation_route,
            {
                "send": END,
                "escalate": "escalation_handler",
                "retry": "router",
            },
        )

        workflow.add_edge("escalation_handler", END)

        return workflow.compile()

    async def _router_node(self, state: AgentState) -> AgentState:
        """Classify intent and route to the right agent"""
        last_message = state["messages"][-1].content if state["messages"] else ""

        routing_prompt = f"""Classify this message and route to the best agent.
Message: {last_message}
Language hint: {state.get('language', 'en')}
Context: {json.dumps(state.get('context', {}))}

Return JSON: {{"agent": "sales|support|lead_qualification|appointment_booking|knowledge|marketing|admin|escalate", "confidence": 0.0-1.0, "reason": "brief reason"}}"""

        response = await self.llm.ainvoke([HumanMessage(content=routing_prompt)])
        try:
            data = json.loads(re.search(r'\{.*\}', response.content, re.DOTALL).group())
            routing = data.get("agent", "support")
            confidence = data.get("confidence", 0.7)
        except Exception:
            routing = "support"
            confidence = 0.5

        return {**state, "routing_decision": routing, "confidence": confidence}

    def _route_to_agent(self, state: AgentState) -> str:
        return state.get("routing_decision", "support")

    async def _run_agent(self, state: AgentState, agent_type: str) -> AgentState:
        """Generic agent runner"""
        persona = AGENT_PERSONAS.get(agent_type, AGENT_PERSONAS["support"])
        system = persona["prompt"].format(business=self.business_name)

        messages = [SystemMessage(content=system)] + state["messages"]
        response = await self.llm.ainvoke(messages)

        return {
            **state,
            "agent_type": agent_type,
            "final_response": response.content,
            "messages": state["messages"] + [response],
        }

    async def _sales_node(self, state: AgentState) -> AgentState:
        return await self._run_agent(state, "sales")

    async def _support_node(self, state: AgentState) -> AgentState:
        return await self._run_agent(state, "support")

    async def _lead_qualification_node(self, state: AgentState) -> AgentState:
        return await self._run_agent(state, "lead_qualification")

    async def _appointment_node(self, state: AgentState) -> AgentState:
        return await self._run_agent(state, "appointment_booking")

    async def _knowledge_node(self, state: AgentState) -> AgentState:
        return await self._run_agent(state, "knowledge")

    async def _marketing_node(self, state: AgentState) -> AgentState:
        return await self._run_agent(state, "marketing")

    async def _admin_node(self, state: AgentState) -> AgentState:
        return await self._run_agent(state, "admin")

    async def _escalation_node(self, state: AgentState) -> AgentState:
        lang = state.get("language", "en")
        escalation_msg = (
            "Samahani, naelekeza suala lako kwa timu yetu ya binadamu. Watawasiliana nawe hivi karibuni."
            if lang == "sw"
            else "I'm escalating this to our human team. They will follow up shortly."
        )
        return {**state, "final_response": escalation_msg, "escalate": True}

    async def _validation_node(self, state: AgentState) -> AgentState:
        """Basic validation — confidence routing"""
        if state.get("confidence", 0.7) < 0.4:
            return {**state, "routing_decision": "escalate"}
        return state

    def _post_validation_route(self, state: AgentState) -> str:
        if state.get("escalate"):
            return "escalate"
        if state.get("confidence", 0.7) < 0.4:
            return "escalate"
        return "send"

    async def process(
        self,
        message: str,
        language: str = "en",
        context: dict = None,
        knowledge_base_id: Optional[str] = None,
    ) -> dict:
        """Main entry point for processing a message through the multi-agent system"""
        initial_state = AgentState(
            messages=[HumanMessage(content=message)],
            agent_type="",
            language=language,
            context=context or {},
            knowledge_base_id=knowledge_base_id,
            routing_decision=None,
            confidence=0.7,
            escalate=False,
            final_response=None,
            metadata={},
        )

        result = await self.graph.ainvoke(initial_state)

        return {
            "response": result.get("final_response", ""),
            "agent_used": result.get("agent_type", "unknown"),
            "confidence": result.get("confidence", 0.7),
            "escalated": result.get("escalate", False),
            "routing": result.get("routing_decision", ""),
        }


# Need re import
import re
