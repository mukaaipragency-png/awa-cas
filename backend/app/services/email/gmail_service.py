"""
Gmail Integration Service — OAuth, Reading, Sending, Threading
"""
import base64
import email as email_lib
from typing import List, Optional
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError


GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly",
    "https://www.googleapis.com/auth/gmail.send",
    "https://www.googleapis.com/auth/gmail.modify",
    "https://www.googleapis.com/auth/gmail.labels",
]


class GmailService:
    """
    Gmail API integration.
    Handles: OAuth, reading inbox, sending replies, labeling, threading.
    """

    def __init__(self, access_token: str, refresh_token: str):
        self.credentials = Credentials(
            token=access_token,
            refresh_token=refresh_token,
            token_uri="https://oauth2.googleapis.com/token",
            client_id="",
            client_secret="",
            scopes=GMAIL_SCOPES,
        )
        self._service = None

    def _get_service(self):
        if not self._service:
            if self.credentials.expired and self.credentials.refresh_token:
                self.credentials.refresh(Request())
            self._service = build("gmail", "v1", credentials=self.credentials)
        return self._service

    async def list_unread_messages(self, max_results: int = 50) -> List[dict]:
        """Fetch unread emails from inbox"""
        service = self._get_service()
        try:
            result = service.users().messages().list(
                userId="me",
                q="is:unread in:inbox",
                maxResults=max_results,
            ).execute()
            messages = result.get("messages", [])
            return messages
        except HttpError as e:
            raise Exception(f"Gmail API error: {e}")

    async def get_message(self, message_id: str) -> dict:
        """Fetch full message details"""
        service = self._get_service()
        msg = service.users().messages().get(
            userId="me",
            id=message_id,
            format="full",
        ).execute()
        return self._parse_message(msg)

    def _parse_message(self, msg: dict) -> dict:
        """Parse Gmail message into a clean dict"""
        headers = {h["name"]: h["value"] for h in msg.get("payload", {}).get("headers", [])}
        body_text = ""
        body_html = ""

        payload = msg.get("payload", {})
        body_text, body_html = self._extract_body(payload)

        return {
            "gmail_message_id": msg["id"],
            "gmail_thread_id": msg.get("threadId"),
            "subject": headers.get("Subject", ""),
            "sender_email": self._extract_email(headers.get("From", "")),
            "sender_name": self._extract_name(headers.get("From", "")),
            "body_text": body_text,
            "body_html": body_html,
            "date": headers.get("Date", ""),
            "labels": msg.get("labelIds", []),
        }

    def _extract_body(self, payload: dict) -> tuple[str, str]:
        """Recursively extract plain text and HTML from MIME payload"""
        text = ""
        html = ""
        mime_type = payload.get("mimeType", "")

        if mime_type == "text/plain":
            data = payload.get("body", {}).get("data", "")
            text = base64.urlsafe_b64decode(data + "==").decode("utf-8", errors="ignore") if data else ""
        elif mime_type == "text/html":
            data = payload.get("body", {}).get("data", "")
            html = base64.urlsafe_b64decode(data + "==").decode("utf-8", errors="ignore") if data else ""
        elif "parts" in payload:
            for part in payload["parts"]:
                t, h = self._extract_body(part)
                text += t
                html += h
        return text, html

    def _extract_email(self, from_header: str) -> str:
        """Extract email from 'Name <email>' format"""
        import re
        match = re.search(r'<(.+?)>', from_header)
        return match.group(1) if match else from_header.strip()

    def _extract_name(self, from_header: str) -> str:
        """Extract name from 'Name <email>' format"""
        import re
        match = re.search(r'^(.+?)\s*<', from_header)
        if match:
            return match.group(1).strip().strip('"')
        return from_header.split("@")[0]

    async def send_reply(
        self,
        to: str,
        subject: str,
        body: str,
        thread_id: str,
        reply_to_message_id: Optional[str] = None,
        from_email: str = "me",
    ) -> dict:
        """Send an email reply"""
        service = self._get_service()
        message = email_lib.message.EmailMessage()
        message["To"] = to
        message["Subject"] = subject
        if reply_to_message_id:
            message["In-Reply-To"] = reply_to_message_id
            message["References"] = reply_to_message_id
        message.set_content(body)

        raw = base64.urlsafe_b64encode(message.as_bytes()).decode()
        result = service.users().messages().send(
            userId="me",
            body={"raw": raw, "threadId": thread_id},
        ).execute()
        return result

    async def mark_as_read(self, message_id: str) -> None:
        service = self._get_service()
        service.users().messages().modify(
            userId="me",
            id=message_id,
            body={"removeLabelIds": ["UNREAD"]},
        ).execute()

    async def add_label(self, message_id: str, label_name: str) -> None:
        """Add a custom AWA-CAS label to an email"""
        service = self._get_service()
        # Get or create label
        labels = service.users().labels().list(userId="me").execute().get("labels", [])
        label_id = next((l["id"] for l in labels if l["name"] == label_name), None)
        if not label_id:
            label = service.users().labels().create(
                userId="me",
                body={"name": label_name, "labelListVisibility": "labelShow"},
            ).execute()
            label_id = label["id"]

        service.users().messages().modify(
            userId="me",
            id=message_id,
            body={"addLabelIds": [label_id]},
        ).execute()
