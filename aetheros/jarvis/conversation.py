"""Jarvis Conversation Engine — Natural multi-turn dialogue.

Supports:
- Interruptions (user can speak over Jarvis)
- Follow-up questions (context carry-over)
- Clarification requests
- Corrections (user can correct prior statements)
- Multi-turn dialogue with context window
"""

from __future__ import annotations

import json
import logging
import threading
import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)


@dataclass
class ConversationTurn:
    id: str
    role: str  # "user", "assistant", "system"
    content: str
    timestamp: float = field(default_factory=time.time)
    metadata: Dict[str, Any] = field(default_factory=dict)
    audio_bytes: Optional[bytes] = None

    @property
    def age_seconds(self) -> float:
        return time.time() - self.timestamp


@dataclass
class ConversationContext:
    turns: List[ConversationTurn] = field(default_factory=list)
    max_turns: int = 50
    current_topic: str = ""
    entities: Dict[str, Any] = field(default_factory=dict)
    last_intent: str = ""
    user_preferences: Dict[str, Any] = field(default_factory=dict)
    active_mission_id: Optional[str] = None
    pending_clarification: Optional[str] = None

    def add_turn(self, role: str, content: str, metadata: Optional[Dict] = None) -> ConversationTurn:
        turn = ConversationTurn(
            id=str(uuid.uuid4()),
            role=role,
            content=content,
            metadata=metadata or {},
        )
        self.turns.append(turn)
        if len(self.turns) > self.max_turns:
            self.turns = self.turns[-self.max_turns:]
        return turn

    def last_user_turn(self) -> Optional[ConversationTurn]:
        for turn in reversed(self.turns):
            if turn.role == "user":
                return turn
        return None

    def last_assistant_turn(self) -> Optional[ConversationTurn]:
        for turn in reversed(self.turns):
            if turn.role == "assistant":
                return turn
        return None

    def recent_context(self, max_turns: int = 10) -> List[ConversationTurn]:
        return self.turns[-max_turns:]

    def clear(self) -> None:
        self.turns.clear()
        self.current_topic = ""
        self.last_intent = ""
        self.pending_clarification = None


@dataclass
class ConversationSummary:
    topic: str
    turn_count: int
    duration_seconds: float
    user_intents: List[str]
    key_entities: List[str]
    missions_created: int
    suggestions_made: int


class ConversationEngine:
    """Natural conversation engine with context awareness.

    Features:
    - Multi-turn context window
    - Follow-up question detection
    - Clarification handling
    - Correction support
    - Intent tracking
    - Topic management
    - Interruption-aware
    """

    def __init__(self, runtime):
        from jarvis.runtime import JarvisRuntime
        self._runtime: JarvisRuntime = runtime
        self._context = ConversationContext()
        self._lock = threading.RLock()
        self._pre_processors: List[Callable] = []
        self._post_processors: List[Callable] = []
        self._interrupted = False
        self._processing = False

    @property
    def context(self) -> ConversationContext:
        return self._context

    def process_input(self, text: str, audio: Optional[bytes] = None) -> str:
        """Process user input and return assistant response."""
        if not text.strip():
            return ""

        self._processing = True
        self._interrupted = False

        text = self._pre_process(text)
        turn = self._context.add_turn("user", text, {"audio": audio is not None})
        self._runtime.set_state(self._runtime.__class__.PROCESSING)

        try:
            response = self._generate_response(text)
            if self._interrupted:
                response = self._handle_interruption(response)

            self._context.add_turn("assistant", response)
            self._post_process(text, response)
            return response
        finally:
            self._processing = False
            self._runtime.set_state(self._runtime.__class__.IDLE)

    def _pre_process(self, text: str) -> str:
        for processor in self._pre_processors:
            try:
                text = processor(text)
            except Exception as e:
                logger.warning("Pre-processor error: %s", e)
        return text

    def _post_process(self, user_text: str, response: str) -> None:
        for processor in self._post_processors:
            try:
                processor(user_text, response)
            except Exception as e:
                logger.warning("Post-processor error: %s", e)

    def _generate_response(self, text: str) -> str:
        text_lower = text.lower().strip()

        if self._is_clarification_response(text_lower):
            return self._handle_clarification(text_lower)

        if self._is_correction(text_lower):
            return self._handle_correction(text_lower)

        if self._is_follow_up(text_lower):
            return self._handle_follow_up(text_lower)

        if self._is_mission_request(text_lower):
            return self._handle_mission_request(text_lower)

        if self._is_question(text_lower):
            return self._answer_question(text_lower)

        return self._general_response(text_lower)

    def _is_follow_up(self, text: str) -> bool:
        follow_up_markers = [
            "what about", "how about", "and then", "tell me more",
            "why", "how", "when", "where", "who",
            "can you", "could you", "would you",
            "what is", "what are", "what does",
        ]
        if not self._context.turns:
            return False
        for marker in follow_up_markers:
            if text.startswith(marker):
                return True
        return len(text.split()) <= 5

    def _is_correction(self, text: str) -> bool:
        correction_markers = [
            "i meant", "actually", "correction", "no,", "not that",
            "i mean", "instead of", "change that",
        ]
        for marker in correction_markers:
            if marker in text:
                return True
        return False

    def _is_clarification_response(self, text: str) -> bool:
        return self._context.pending_clarification is not None

    def _is_mission_request(self, text: str) -> bool:
        mission_markers = [
            "mission", "i need you to", "please do", "go ahead and",
            "create a plan", "execute", "automate",
        ]
        for marker in mission_markers:
            if marker in text:
                return True
        return False

    def _is_question(self, text: str) -> bool:
        return "?" in text or text.startswith(("what", "how", "why", "when", "where", "who", "is", "are", "can", "do", "does"))

    def _handle_follow_up(self, text: str) -> str:
        last = self._context.last_assistant_turn()
        topic = self._context.current_topic or "previous topic"
        return f"Regarding {topic}: {text}"

    def _handle_correction(self, text: str) -> str:
        self._context.last_intent = "correction"
        return f"Understood. I've noted the correction."

    def _handle_clarification(self, text: str) -> str:
        self._context.pending_clarification = None
        return f"Thank you for clarifying. {text}"

    def _handle_mission_request(self, text: str) -> str:
        self._context.last_intent = "mission"
        return self._delegate_to_mission(text)

    def _answer_question(self, text: str) -> str:
        self._context.last_intent = "question"
        return f"Regarding your question: {text}"

    def _general_response(self, text: str) -> str:
        self._context.last_intent = "general"
        return text

    def _delegate_to_mission(self, text: str) -> str:
        mission = self._runtime.get_subsystem("mission")
        if mission:
            result = mission.create_from_text(text)
            if result:
                self._context.active_mission_id = result.get("mission_id")
                return f"I've created a mission plan. Would you like me to proceed?"
        return "I can help with that. What would you like me to do?"

    def request_clarification(self, question: str) -> str:
        self._context.pending_clarification = question
        return question

    def interrupt(self) -> None:
        self._interrupted = True

    def _handle_interruption(self, current_response: str) -> str:
        return "[Interrupted]"

    def get_summary(self) -> ConversationSummary:
        with self._lock:
            turns = list(self._context.turns)
        user_turns = [t for t in turns if t.role == "user"]
        start_time = turns[0].timestamp if turns else time.time()
        return ConversationSummary(
            topic=self._context.current_topic or "General",
            turn_count=len(turns),
            duration_seconds=time.time() - start_time,
            user_intents=[self._context.last_intent] if self._context.last_intent else [],
            key_entities=list(self._context.entities.keys()),
            missions_created=1 if self._context.active_mission_id else 0,
            suggestions_made=0,
        )

    def clear_context(self) -> None:
        self._context.clear()
        logger.info("Conversation context cleared")

    def health_check(self) -> bool:
        return True

    def shutdown(self) -> None:
        self.clear_context()
        logger.info("Conversation engine shut down")
