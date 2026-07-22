"""Native notifications — send, queue, manage desktop notifications."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Optional

logger = logging.getLogger(__name__)


@dataclass
class Notification:
    id: str
    title: str
    body: str
    icon: str = ""
    urgency: str = "normal"
    actions: list[dict] = field(default_factory=list)
    timeout_ms: int = 5000
    silent: bool = False
    source: str = ""
    created_at: str = field(default_factory=lambda: datetime.utcnow().isoformat() + "Z")
    read: bool = False
    category: str = "general"


class NotificationService:
    def __init__(self, max_history: int = 500):
        self._history: list[Notification] = []
        self._max_history = max_history
        self._listeners: list[callable] = []

    def on_notification(self, listener: callable):
        self._listeners.append(listener)

    def notify(self, notification: Notification):
        self._history.append(notification)
        if len(self._history) > self._max_history:
            self._history = self._history[-self._max_history:]
        for listener in self._listeners:
            try:
                listener(notification)
            except Exception as e:
                logger.error("Notification listener error: %s", e)
        logger.info("Notification: %s - %s", notification.title,
                     notification.body[:60])

    def send(self, title: str, body: str, icon: str = "",
              urgency: str = "normal", category: str = "general",
              timeout_ms: int = 5000, silent: bool = False) -> Notification:
        import uuid
        notification = Notification(
            id=str(uuid.uuid4()), title=title, body=body,
            icon=icon, urgency=urgency, timeout_ms=timeout_ms,
            silent=silent, category=category,
        )
        self.notify(notification)
        return notification

    def mark_read(self, notification_id: str) -> bool:
        for n in self._history:
            if n.id == notification_id:
                n.read = True
                return True
        return False

    def mark_all_read(self):
        for n in self._history:
            n.read = True

    def get_history(self, limit: int = 50,
                     unread_only: bool = False) -> list[dict]:
        notifications = self._history
        if unread_only:
            notifications = [n for n in notifications if not n.read]
        return [n.__dict__ for n in notifications[-limit:]]

    def get_unread_count(self) -> int:
        return sum(1 for n in self._history if not n.read)

    def clear(self):
        self._history.clear()

    def get_stats(self) -> dict:
        return {
            "total": len(self._history),
            "unread": self.get_unread_count(),
            "categories": len(set(n.category for n in self._history)),
        }

    def close(self):
        self._history.clear()
        self._listeners.clear()
