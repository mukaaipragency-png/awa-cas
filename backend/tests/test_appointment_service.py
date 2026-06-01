"""
Tests for Appointment Booking Service (Tanzania)
"""
import pytest
from datetime import datetime, date
import pytz
from app.services.appointment.appointment_service import AppointmentService, TANZANIA_TZ, BUSINESS_HOURS


class TestAppointmentService:

    def setup_method(self):
        import os
        os.environ.setdefault("ANTHROPIC_API_KEY", "test")
        os.environ.setdefault("SECRET_KEY", "test_secret_key_minimum_32_chars_long_!!")
        os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://test:test@localhost/test")

    def test_business_hours_weekday_open(self):
        service = AppointmentService()
        # Monday 10am EAT
        dt = datetime(2025, 6, 2, 10, 0, tzinfo=TANZANIA_TZ)  # Monday
        assert service.is_business_hours(dt) is True

    def test_business_hours_weekday_closed_evening(self):
        service = AppointmentService()
        # Monday 9pm EAT
        dt = datetime(2025, 6, 2, 21, 0, tzinfo=TANZANIA_TZ)
        assert service.is_business_hours(dt) is False

    def test_business_hours_saturday_morning_open(self):
        service = AppointmentService()
        # Saturday 10am EAT
        dt = datetime(2025, 6, 7, 10, 0, tzinfo=TANZANIA_TZ)  # Saturday
        assert service.is_business_hours(dt) is True

    def test_business_hours_saturday_afternoon_closed(self):
        service = AppointmentService()
        # Saturday 3pm EAT (closes at 2pm)
        dt = datetime(2025, 6, 7, 15, 0, tzinfo=TANZANIA_TZ)
        assert service.is_business_hours(dt) is False

    def test_business_hours_sunday_closed(self):
        service = AppointmentService()
        # Sunday 10am EAT
        dt = datetime(2025, 6, 8, 10, 0, tzinfo=TANZANIA_TZ)  # Sunday
        assert service.is_business_hours(dt) is False

    def test_get_available_slots_monday(self):
        service = AppointmentService()
        slots = service.get_available_slots(date(2025, 6, 2))  # Monday
        assert len(slots) > 0
        assert "08:00" in slots
        assert "17:00" in slots  # Last slot before 18:00

    def test_get_available_slots_sunday_empty(self):
        service = AppointmentService()
        slots = service.get_available_slots(date(2025, 6, 8))  # Sunday
        assert len(slots) == 0

    def test_booking_confirmation_swahili(self):
        service = AppointmentService()
        booking = {
            "name": "Juma",
            "service": "AI Consultation",
            "date": "Juni 5, 2025",
            "time": "10:00",
            "phone": "+255712345678",
        }
        msg = service.format_booking_confirmation(booking, language="sw")
        assert "Juma" in msg
        assert "Miadi" in msg
        assert "10:00" in msg

    def test_booking_confirmation_english(self):
        service = AppointmentService()
        booking = {
            "name": "Amina",
            "service": "Demo Call",
            "date": "June 5, 2025",
            "time": "14:00",
        }
        msg = service.format_booking_confirmation(booking, language="en")
        assert "Amina" in msg
        assert "Appointment Confirmed" in msg
        assert "EAT" in msg
