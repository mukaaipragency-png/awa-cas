"""
Appointment Booking Service
Tanzania business hours: Mon-Fri 8am-6pm, Sat 8am-2pm EAT (UTC+3)
Integrates with Calendly, Google Calendar, and internal booking
"""
from datetime import datetime, timedelta, time, date
from typing import Optional, List
import pytz
from anthropic import AsyncAnthropic
from app.core.config import settings

TANZANIA_TZ = pytz.timezone("Africa/Dar_es_Salaam")

# Business hours (EAT)
BUSINESS_HOURS = {
    0: (time(8, 0), time(18, 0)),  # Monday
    1: (time(8, 0), time(18, 0)),  # Tuesday
    2: (time(8, 0), time(18, 0)),  # Wednesday
    3: (time(8, 0), time(18, 0)),  # Thursday
    4: (time(8, 0), time(18, 0)),  # Friday
    5: (time(8, 0), time(14, 0)),  # Saturday
    # Sunday: closed
}

BOOKING_PROMPT = """You are Baraka, an appointment booking assistant for {business_name} in Tanzania.
Your goal is to collect appointment details conversationally.

Required fields:
1. Customer name (jina)
2. Phone number (nambari ya simu)
3. Service type (aina ya huduma)
4. Preferred date (tarehe unayoipenda)
5. Preferred time (saa unayoipendelea)
6. Any special requirements (mahitaji maalum)

Current collected data: {collected_data}
Missing fields: {missing_fields}

Tanzania business hours: Mon-Fri 8am-6pm, Sat 8am-2pm (EAT UTC+3)

Customer message: {message}

Instructions:
- If all data is collected, confirm the booking
- If some data is missing, ask for the next missing field naturally
- Be conversational and friendly
- Support Swahili/English/Swanglish

Respond naturally to continue the booking conversation."""


class AppointmentService:
    """
    Complete appointment booking system.
    Handles conversation flow, availability checking, and confirmation.
    """

    def __init__(self, business_name: str = "Automate With AI Tanzania"):
        self.business_name = business_name
        self.client = AsyncAnthropic(api_key=settings.ANTHROPIC_API_KEY)

    def is_business_hours(self, dt: Optional[datetime] = None) -> bool:
        """Check if a datetime falls within Tanzania business hours"""
        if dt is None:
            dt = datetime.now(TANZANIA_TZ)
        elif dt.tzinfo is None:
            dt = TANZANIA_TZ.localize(dt)

        weekday = dt.weekday()
        if weekday not in BUSINESS_HOURS:
            return False

        open_time, close_time = BUSINESS_HOURS[weekday]
        current_time = dt.time()
        return open_time <= current_time <= close_time

    def get_next_available_slot(
        self,
        from_dt: Optional[datetime] = None,
        duration_minutes: int = 60,
    ) -> datetime:
        """Get the next available appointment slot"""
        if from_dt is None:
            from_dt = datetime.now(TANZANIA_TZ) + timedelta(hours=1)

        # Round up to next 30-min slot
        minutes = from_dt.minute
        if minutes < 30:
            from_dt = from_dt.replace(minute=30, second=0, microsecond=0)
        else:
            from_dt = from_dt.replace(minute=0, second=0, microsecond=0) + timedelta(hours=1)

        # Find next business hours slot
        for _ in range(14):  # Try up to 14 days
            weekday = from_dt.weekday()
            if weekday in BUSINESS_HOURS:
                open_time, close_time = BUSINESS_HOURS[weekday]
                slot_time = from_dt.time()
                if open_time <= slot_time:
                    end_time = (from_dt + timedelta(minutes=duration_minutes)).time()
                    if end_time <= close_time:
                        return from_dt
                # Move to next day opening
                from_dt = datetime.combine(
                    from_dt.date() + timedelta(days=1),
                    BUSINESS_HOURS.get(
                        (from_dt.weekday() + 1) % 7,
                        BUSINESS_HOURS.get(0, (time(8, 0), time(18, 0)))
                    )[0],
                    tzinfo=TANZANIA_TZ,
                )
            else:
                from_dt += timedelta(days=1)
                from_dt = from_dt.replace(hour=8, minute=0)

        return from_dt

    def get_available_slots(self, target_date: date, slot_duration: int = 60) -> List[str]:
        """Get all available time slots for a given date"""
        weekday = target_date.weekday()
        if weekday not in BUSINESS_HOURS:
            return []

        open_time, close_time = BUSINESS_HOURS[weekday]
        slots = []
        current = datetime.combine(target_date, open_time, tzinfo=TANZANIA_TZ)
        end = datetime.combine(target_date, close_time, tzinfo=TANZANIA_TZ)

        while current + timedelta(minutes=slot_duration) <= end:
            slots.append(current.strftime("%H:%M"))
            current += timedelta(minutes=30)

        return slots

    async def process_booking_conversation(
        self,
        message: str,
        collected_data: dict,
        language: str = "en",
    ) -> dict:
        """
        Process a booking conversation turn.
        Returns updated collected_data and AI response.
        """
        required_fields = ["name", "phone", "service", "date", "time"]
        missing = [f for f in required_fields if not collected_data.get(f)]

        # Extract data from message
        extracted = await self._extract_booking_data(message, language)
        for key, value in extracted.items():
            if value and not collected_data.get(key):
                collected_data[key] = value

        # Check again after extraction
        missing = [f for f in required_fields if not collected_data.get(f)]
        is_complete = len(missing) == 0

        # Generate conversational response
        prompt = BOOKING_PROMPT.format(
            business_name=self.business_name,
            collected_data=str(collected_data),
            missing_fields=str(missing),
            message=message,
        )

        response = await self.client.messages.create(
            model=settings.AI_DEFAULT_MODEL,
            max_tokens=400,
            messages=[{"role": "user", "content": prompt}],
        )

        return {
            "response": response.content[0].text,
            "collected_data": collected_data,
            "is_complete": is_complete,
            "missing_fields": missing,
        }

    async def _extract_booking_data(self, message: str, language: str) -> dict:
        """Extract booking fields from natural language"""
        import json, re

        prompt = f"""Extract appointment booking information from this message.
Language: {language}
Message: {message}

Return JSON only (use null for missing fields):
{{
  "name": null,
  "phone": null,
  "service": null,
  "date": null,
  "time": null,
  "requirements": null
}}"""

        try:
            resp = await self.client.messages.create(
                model=settings.AI_DEFAULT_MODEL,
                max_tokens=200,
                messages=[{"role": "user", "content": prompt}],
            )
            match = re.search(r'\{.*\}', resp.content[0].text, re.DOTALL)
            if match:
                data = json.loads(match.group())
                return {k: v for k, v in data.items() if v is not None}
        except Exception:
            pass
        return {}

    def format_booking_confirmation(self, booking: dict, language: str = "en") -> str:
        """Format a booking confirmation message"""
        if language == "sw":
            return f"""✅ *Miadi Imepangwa!*

Ndugu {booking.get('name', '')},

Miadi yako imepangwa:
📅 Tarehe: {booking.get('date', '')}
⏰ Saa: {booking.get('time', '')} (EAT)
💼 Huduma: {booking.get('service', '')}
📍 Mahali: {booking.get('location', 'Ofisi yetu')}

📱 Kwa mabadiliko: WhatsApp/Simu

Asante kwa kuchagua {self.business_name}! 🙏"""
        else:
            return f"""✅ *Appointment Confirmed!*

Dear {booking.get('name', '')},

Your appointment is scheduled:
📅 Date: {booking.get('date', '')}
⏰ Time: {booking.get('time', '')} EAT (UTC+3)
💼 Service: {booking.get('service', '')}
📍 Location: {booking.get('location', 'Our Office')}

📱 Changes: WhatsApp/Call us

Thank you for choosing {self.business_name}! 🙏"""
