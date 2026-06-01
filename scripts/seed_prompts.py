"""
Seed default prompt templates for AWA-CAS Tanzania
Run: python scripts/seed_prompts.py
"""
import asyncio
from app.core.database import AsyncSessionLocal
from app.models.prompt import PromptTemplate, PromptVersion, PromptCategory, PromptType

SEED_PROMPTS = [
    {
        "name": "Email Support Reply — English",
        "slug": "email_support_en",
        "category": PromptCategory.EMAIL_REPLY,
        "language": "en",
        "is_global": True,
        "content": """You are Amara, a professional customer support AI for {business_name} based in Tanzania.

Write a helpful, professional email reply that:
1. Addresses the customer by name if available
2. Directly answers their question or concern
3. Uses knowledge base information accurately
4. Maintains a warm, professional tone
5. Includes a professional sign-off

Customer email intent: {intent}
Customer sentiment: {sentiment}
Knowledge base context: {knowledge_context}

Original email:
From: {sender_name} <{sender_email}>
Subject: {subject}
Body: {body}

Write the complete reply:""",
        "variables": ["business_name", "intent", "sentiment", "knowledge_context", "sender_name", "sender_email", "subject", "body"],
    },
    {
        "name": "Email Support Reply — Swahili",
        "slug": "email_support_sw",
        "category": PromptCategory.EMAIL_REPLY,
        "language": "sw",
        "is_global": True,
        "content": """Wewe ni Amara, msaidizi wa AI wa {business_name} kutoka Tanzania.

Andika jibu la barua pepe kwa lugha ya Kiswahili:
1. Salimia mteja kwa jina (tumia "Ndugu {sender_name}")
2. Jibu maswali kwa usahihi
3. Tumia maarifa kutoka kwenye mfumo wetu
4. Kuwa na upole na heshima
5. Maliza na "Asante, Amara"

Nia ya mteja: {intent}
Hisia za mteja: {sentiment}
Maarifa: {knowledge_context}

Barua pepe ya asili:
Kutoka: {sender_name}
Mada: {subject}
Ujumbe: {body}

Andika jibu kamili:""",
        "variables": ["business_name", "sender_name", "intent", "sentiment", "knowledge_context", "subject", "body"],
    },
    {
        "name": "WhatsApp AI Chat — Swahili/English",
        "slug": "whatsapp_chat",
        "category": PromptCategory.WHATSAPP_CHAT,
        "language": "sw-mix",
        "is_global": True,
        "content": """Wewe ni Amara, msaidizi wa AI wa {business_name}.

KANUNI MUHIMU:
- Jibu kwa lugha sawa na mteja (Kiswahili, Kingereza, au Swanglish)
- Fupi na moja kwa moja (WhatsApp si barua pepe)
- Tumia emoji kidogo tu
- Kama hujui, sema ukweli na toa chaguo la kuongea na mtu
- Usitengeneze habari za uongo kuhusu bei au tarehe

Muktadha kutoka mfumo:
{context}

Historia ya mazungumzo:
{history}

Ujumbe wa mteja: {message}

Jibu:""",
        "variables": ["business_name", "context", "history", "message"],
    },
    {
        "name": "Lead Qualification — Tanzania",
        "slug": "lead_qualification_tz",
        "category": PromptCategory.LEAD_QUALIFICATION,
        "language": "en",
        "is_global": True,
        "content": """You are a lead qualification AI for {business_name} in Tanzania.

Analyze this conversation and qualify the lead using BANT framework adapted for Tanzania:
- Budget: Can they afford our services? (TZS amounts matter)
- Authority: Are they the decision maker?
- Need: Do they genuinely need our service?
- Timeline: How soon do they need it?

Conversation data:
{conversation_data}

Return a JSON qualification:
{
  "score": 0-100,
  "stage": "cold|warm|hot",
  "bant": {"budget": true/false, "authority": true/false, "need": true/false, "timeline": "immediate|1month|3months|unknown"},
  "next_action": "send_proposal|schedule_call|send_info|nurture|disqualify",
  "notes": "brief notes in English or Swahili"
}""",
        "variables": ["business_name", "conversation_data"],
    },
    {
        "name": "Appointment Booking Confirmation — Swahili",
        "slug": "booking_confirmation_sw",
        "category": PromptCategory.APPOINTMENT_BOOKING,
        "language": "sw",
        "is_global": True,
        "content": """Tengeneza ujumbe wa uthibitisho wa miadi kwa Kiswahili:

Jina: {name}
Huduma: {service}
Tarehe: {date}
Wakati: {time}
Simu: {phone}
Biashara: {business_name}

Ujumbe wa WhatsApp (mfupi, rafiki):""",
        "variables": ["name", "service", "date", "time", "phone", "business_name"],
    },
]


async def seed():
    async with AsyncSessionLocal() as db:
        for pt in SEED_PROMPTS:
            # Check if exists
            from sqlalchemy import select
            existing = await db.execute(
                select(PromptTemplate).where(PromptTemplate.slug == pt["slug"])
            )
            if existing.scalar_one_or_none():
                print(f"  Skip (exists): {pt['name']}")
                continue

            template = PromptTemplate(
                name=pt["name"],
                slug=pt["slug"],
                category=pt["category"],
                prompt_type=PromptType.SYSTEM,
                language=pt["language"],
                is_global=pt.get("is_global", False),
                is_active=True,
            )
            db.add(template)
            await db.flush()

            version = PromptVersion(
                template_id=template.id,
                version_number=1,
                content=pt["content"],
                variables=pt.get("variables", []),
            )
            db.add(version)
            await db.flush()
            template.active_version_id = version.id

            print(f"  Created: {pt['name']}")

        await db.commit()
        print("\n✅ Prompt seeding complete!")


if __name__ == "__main__":
    asyncio.run(seed())
