"""
WhatsApp Bot Engine — Flow-based conversation management
Handles: Welcome, FAQ, Lead Collection, Booking, Human Escalation
"""
from enum import Enum
from typing import Optional
from app.services.whatsapp.whatsapp_service import WhatsAppService
from app.services.knowledge.rag_service import RAGService
from app.services.whatsapp.whatsapp_ai_service import WhatsAppAIService


class BotFlow(str, Enum):
    START = "start"
    MAIN_MENU = "main_menu"
    FAQ = "faq"
    LEAD_COLLECTION = "lead_collection"
    APPOINTMENT = "appointment"
    HUMAN_HANDOFF = "human_handoff"
    AI_CHAT = "ai_chat"


# Lead collection steps
LEAD_STEPS = ["name", "email", "phone", "service_interest", "company"]

# Appointment booking steps
APPOINTMENT_STEPS = ["name", "service", "preferred_date", "preferred_time", "phone", "confirm"]

# FAQ categories for Tanzania context
FAQ_CATEGORIES = {
    "sw": [
        {"id": "faq_pricing", "title": "💰 Bei na Malipo"},
        {"id": "faq_services", "title": "🛠️ Huduma Zetu"},
        {"id": "faq_location", "title": "📍 Mahali Tulipo"},
        {"id": "faq_hours", "title": "⏰ Masaa ya Kazi"},
        {"id": "faq_contact", "title": "📞 Wasiliana Nasi"},
    ],
    "en": [
        {"id": "faq_pricing", "title": "💰 Pricing & Payment"},
        {"id": "faq_services", "title": "🛠️ Our Services"},
        {"id": "faq_location", "title": "📍 Location & Branches"},
        {"id": "faq_hours", "title": "⏰ Working Hours"},
        {"id": "faq_contact", "title": "📞 Contact Us"},
    ],
}

ESCALATION_KEYWORDS = {
    "sw": ["mtu", "agent", "msaada wa haraka", "tatizo kubwa", "manager", "mkurugenzi"],
    "en": ["human", "agent", "urgent", "manager", "director", "complaint", "escalate"],
    "sw-mix": ["human", "mtu", "agent", "haraka", "urgent"],
}

BOOKING_PROMPTS = {
    "sw": {
        "name": "Tafadhali nipe jina lako kamili:",
        "service": "Ni huduma gani unayohitaji?\n1. Ushauri\n2. Mafunzo\n3. Utekelezaji\n4. Nyingine",
        "preferred_date": "Ni siku gani inakufaa? (Mfano: Jumatatu 2 Juni 2025)",
        "preferred_time": "Ni wakati gani? (Mfano: 10:00 asubuhi)",
        "phone": "Namba ya simu yako:",
        "confirm": "✅ Ahsante! Naomba uthibitishe taarifa zako:",
    },
    "en": {
        "name": "Please provide your full name:",
        "service": "Which service do you need?\n1. Consultation\n2. Training\n3. Implementation\n4. Other",
        "preferred_date": "What date works for you? (e.g., Monday June 2, 2025)",
        "preferred_time": "What time? (e.g., 10:00 AM)",
        "phone": "Your phone number:",
        "confirm": "✅ Thank you! Please confirm your booking details:",
    },
}


class WhatsAppBotEngine:
    """
    Flow-based conversation engine for WhatsApp.
    Manages state machines, FAQ, lead collection, booking, and AI chat.
    """

    def __init__(
        self,
        wa_service: WhatsAppService,
        rag_service: RAGService,
        ai_service: WhatsAppAIService,
        knowledge_base_id: Optional[str] = None,
        business_name: str = "Automate With AI Tanzania",
    ):
        self.wa = wa_service
        self.rag = rag_service
        self.ai = ai_service
        self.kb_id = knowledge_base_id
        self.business_name = business_name

    async def process_message(
        self,
        conversation: dict,
        incoming: dict,
    ) -> dict:
        """
        Main entry point. Routes message to correct handler.
        Returns updated conversation state.
        """
        text = (incoming.get("text_body") or "").strip()
        interactive = incoming.get("interactive_reply")
        lang = conversation.get("detected_language", "en")
        flow = conversation.get("current_flow", BotFlow.START)
        state = conversation.get("flow_state", {})
        context = conversation.get("context", {})
        to = incoming["from_phone"]

        # Check for escalation keywords
        if self._should_escalate(text, lang):
            await self._handle_escalation(to, lang, conversation)
            return {**conversation, "status": "escalated", "current_flow": BotFlow.HUMAN_HANDOFF}

        # Route by flow
        if flow == BotFlow.START or not flow:
            return await self._handle_start(to, lang, incoming, conversation)

        elif flow == BotFlow.MAIN_MENU:
            return await self._handle_menu_selection(to, text, interactive, lang, conversation)

        elif flow == BotFlow.FAQ:
            return await self._handle_faq(to, text, interactive, lang, conversation)

        elif flow == BotFlow.LEAD_COLLECTION:
            return await self._handle_lead_collection(to, text, lang, conversation, state, context)

        elif flow == BotFlow.APPOINTMENT:
            return await self._handle_appointment(to, text, lang, conversation, state, context)

        elif flow == BotFlow.AI_CHAT:
            return await self._handle_ai_chat(to, text, lang, conversation)

        return conversation

    async def _handle_start(self, to: str, lang: str, incoming: dict, conv: dict) -> dict:
        name = incoming.get("contact_name", "")
        await self.wa.send_welcome_message(to, name, lang)
        await self._send_main_menu(to, lang)
        return {**conv, "current_flow": BotFlow.MAIN_MENU, "flow_state": {}}

    async def _send_main_menu(self, to: str, lang: str) -> None:
        menus = {
            "sw": {"body": "Chagua chaguo:", "btn": "📋 Menyu"},
            "en": {"body": "Choose an option:", "btn": "📋 Menu"},
        }
        m = menus.get(lang, menus["en"])
        sections = [
            {
                "title": "Huduma" if lang == "sw" else "Services",
                "rows": [
                    {"id": "menu_faq", "title": "❓ Maswali", "description": "FAQ & Info"} if lang == "sw"
                    else {"id": "menu_faq", "title": "❓ FAQs", "description": "Frequently asked questions"},
                    {"id": "menu_lead", "title": "📝 Ombi la Biashara", "description": "Wasiliana nasi"}
                    if lang == "sw"
                    else {"id": "menu_lead", "title": "📝 Business Inquiry", "description": "Get in touch"},
                    {"id": "menu_book", "title": "📅 Panga Miadi", "description": "Book a consultation"}
                    if lang == "sw"
                    else {"id": "menu_book", "title": "📅 Book Appointment", "description": "Schedule a call"},
                    {"id": "menu_ai", "title": "🤖 Chati na AI", "description": "Zungumza na AI"}
                    if lang == "sw"
                    else {"id": "menu_ai", "title": "🤖 Chat with AI", "description": "Ask me anything"},
                    {"id": "menu_human", "title": "👤 Mtu", "description": "Zungumza na mtu"}
                    if lang == "sw"
                    else {"id": "menu_human", "title": "👤 Human Agent", "description": "Talk to a person"},
                ],
            }
        ]
        await self.wa.send_list_menu(
            to=to,
            header=self.business_name,
            body=m["body"],
            footer="Powered by Automate With AI",
            button_text=m["btn"],
            sections=sections,
        )

    async def _handle_menu_selection(self, to, text, interactive, lang, conv):
        selection = interactive.get("list_reply", {}).get("id", "") if interactive else text.strip()
        if "faq" in selection or text in ["1", "❓"]:
            await self._send_faq_categories(to, lang)
            return {**conv, "current_flow": BotFlow.FAQ}
        elif "lead" in selection or text in ["2", "📝"]:
            await self._start_lead_collection(to, lang)
            return {**conv, "current_flow": BotFlow.LEAD_COLLECTION, "flow_state": {"step": 0}}
        elif "book" in selection or text in ["3", "📅"]:
            await self._start_appointment_booking(to, lang)
            return {**conv, "current_flow": BotFlow.APPOINTMENT, "flow_state": {"step": 0}}
        elif "ai" in selection or text in ["4", "🤖"]:
            msg = "Niulize chochote! Nipo hapa kukusaidia." if lang == "sw" else "Ask me anything! I'm here to help."
            await self.wa.send_text(to, msg)
            return {**conv, "current_flow": BotFlow.AI_CHAT}
        elif "human" in selection or text in ["5", "👤"]:
            await self._handle_escalation(to, lang, conv)
            return {**conv, "current_flow": BotFlow.HUMAN_HANDOFF, "status": "escalated"}
        else:
            await self._send_main_menu(to, lang)
            return conv

    async def _send_faq_categories(self, to: str, lang: str) -> None:
        cats = FAQ_CATEGORIES.get(lang, FAQ_CATEGORIES["en"])
        body = "Chagua mada:" if lang == "sw" else "Choose a topic:"
        sections = [{"title": "FAQs", "rows": [{"id": c["id"], "title": c["title"]} for c in cats]}]
        await self.wa.send_list_menu(to, "❓ FAQs", body, "", "📋 Chagua" if lang == "sw" else "📋 Select", sections)

    async def _handle_faq(self, to, text, interactive, lang, conv):
        topic_id = interactive.get("list_reply", {}).get("id", "") if interactive else ""
        query = text if not topic_id else topic_id.replace("faq_", "").replace("_", " ")
        if self.kb_id:
            results = await self.rag.search(query, self.kb_id, top_k=2, language=lang)
            answer = results[0]["text"] if results else ""
        if not answer:
            answer = await self.ai.answer_faq(query, lang)
        await self.wa.send_text(to, f"ℹ️ {answer}")
        back_msg = "\n\nAndika *menu* kurudi." if lang == "sw" else "\n\nType *menu* to go back."
        await self.wa.send_text(to, back_msg)
        return conv

    async def _start_lead_collection(self, to: str, lang: str) -> None:
        prompts = BOOKING_PROMPTS.get(lang, BOOKING_PROMPTS["en"])
        await self.wa.send_text(to, prompts["name"])

    async def _handle_lead_collection(self, to, text, lang, conv, state, context):
        step = state.get("step", 0)
        steps = ["name", "email", "service_interest"]
        if step < len(steps):
            context[steps[step]] = text
            state["step"] = step + 1
            if step + 1 < len(steps):
                next_prompts = {
                    "name": "📧 Email yako:" if lang == "sw" else "📧 Your email:",
                    "email": "Unahitaji huduma gani?" if lang == "sw" else "What service are you interested in?",
                }
                await self.wa.send_text(to, next_prompts.get(steps[step], ""))
            else:
                summary = f"✅ Asante {context.get('name', '')}! Tutawasiliana nawe hivi karibuni." \
                    if lang == "sw" else \
                    f"✅ Thank you {context.get('name', '')}! We'll be in touch soon."
                await self.wa.send_text(to, summary)
                return {**conv, "current_flow": BotFlow.MAIN_MENU, "flow_state": {}, "context": context, "lead_stage": "new"}
        return {**conv, "flow_state": state, "context": context}

    async def _start_appointment_booking(self, to: str, lang: str) -> None:
        prompts = BOOKING_PROMPTS.get(lang, BOOKING_PROMPTS["en"])
        await self.wa.send_text(to, prompts["name"])

    async def _handle_appointment(self, to, text, lang, conv, state, context):
        steps = list(BOOKING_PROMPTS.get(lang, BOOKING_PROMPTS["en"]).keys())
        step = state.get("step", 0)
        if step < len(steps):
            context[steps[step]] = text
            state["step"] = step + 1
            if step + 1 < len(steps):
                next_key = steps[step + 1]
                prompt = BOOKING_PROMPTS.get(lang, BOOKING_PROMPTS["en"])[next_key]
                await self.wa.send_text(to, prompt)
            else:
                summary = (
                    f"✅ *Miadi Imehifadhiwa!*\n\n"
                    f"👤 Jina: {context.get('name')}\n"
                    f"🛠️ Huduma: {context.get('service')}\n"
                    f"📅 Tarehe: {context.get('preferred_date')}\n"
                    f"⏰ Wakati: {context.get('preferred_time')}\n"
                    f"📞 Simu: {context.get('phone')}\n\n"
                    f"Tutakutumia uthibitisho hivi karibuni."
                ) if lang == "sw" else (
                    f"✅ *Appointment Booked!*\n\n"
                    f"👤 Name: {context.get('name')}\n"
                    f"🛠️ Service: {context.get('service')}\n"
                    f"📅 Date: {context.get('preferred_date')}\n"
                    f"⏰ Time: {context.get('preferred_time')}\n"
                    f"📞 Phone: {context.get('phone')}\n\n"
                    f"We'll send you a confirmation shortly."
                )
                await self.wa.send_text(to, summary)
                return {**conv, "current_flow": BotFlow.MAIN_MENU, "flow_state": {}, "context": context}
        return {**conv, "flow_state": state, "context": context}

    async def _handle_ai_chat(self, to, text, lang, conv):
        response = await self.ai.chat(text, lang, self.kb_id, conv.get("context", {}))
        await self.wa.send_text(to, response)
        return conv

    async def _handle_escalation(self, to: str, lang: str, conv: dict) -> None:
        msgs = {
            "sw": "⏳ Naelekeza mazungumzo yetu kwa wakala wa binadamu. Tafadhali subiri dakika 2-5. Asante kwa uvumilivu wako! 🙏",
            "en": "⏳ I'm connecting you to a human agent now. Please wait 2-5 minutes. Thank you for your patience! 🙏",
        }
        await self.wa.send_text(to, msgs.get(lang, msgs["en"]))

    def _should_escalate(self, text: str, lang: str) -> bool:
        text_lower = text.lower()
        keywords = ESCALATION_KEYWORDS.get(lang, ESCALATION_KEYWORDS["en"])
        return any(kw in text_lower for kw in keywords)
