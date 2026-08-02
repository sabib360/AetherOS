"""Core Jarvis Runtime — Lifecycle, health, diagnostics, recovery.

Responsibilities:
- Initialize all subsystems
- Sleep / Wake / Pause / Resume / Shutdown
- Health monitoring and diagnostics
- Automatic recovery
"""

from __future__ import annotations

import enum
import logging
import os
import platform
import threading
import time
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Tuple

logger = logging.getLogger(__name__)


class JarvisState(enum.Enum):
    STOPPED = "stopped"
    STARTING = "starting"
    SLEEPING = "sleeping"
    IDLE = "idle"
    LISTENING = "listening"
    PROCESSING = "processing"
    SPEAKING = "speaking"
    ACTIVE = "active"
    PAUSED = "paused"
    ERROR = "error"
    RECOVERING = "recovering"
    SHUTDOWN = "shutdown"


@dataclass
class JarvisConfig:
    enable_voice: bool = True
    enable_wake_word: bool = True
    enable_proactive: bool = True
    enable_briefing: bool = True
    enable_mission: bool = True
    enable_notification_intel: bool = True
    enable_presence: bool = True
    enable_suggestions: bool = True
    enable_persona: bool = True
    enable_accessibility: bool = True
    wake_words: List[str] = field(default_factory=lambda: ["jarvis", "aether", "assistant"])
    voice_mode: str = "push_to_talk"
    idle_timeout: float = 300.0
    auto_sleep_timeout: float = 1800.0
    max_listeners: int = 5
    diagnostics_interval: float = 60.0
    recovery_attempts: int = 3
    data_dir: str = field(default_factory=lambda: os.path.join(
        os.path.expanduser("~"), ".aetheros", "jarvis"
    ))


@dataclass
class JarvisStatus:
    state: JarvisState = JarvisState.STOPPED
    uptime_seconds: float = 0.0
    listening_since: Optional[float] = None
    last_activity: Optional[float] = None
    last_wake_word: Optional[str] = None
    active_conversation: bool = False
    active_mission: Optional[str] = None
    error_count: int = 0
    last_error: Optional[str] = None
    subsystem_status: Dict[str, bool] = field(default_factory=dict)
    version: str = "1.0.0"


class JarvisRuntime:
    """Core Jarvis Runtime — orchestrates all Jarvis subsystems.

    Lifecycle: STOPPED -> STARTING -> IDLE -> LISTENING/PROCESSING/SPEAKING/ACTIVE
               -> PAUSED/SLEEPING -> SHUTDOWN
    Auto-recovery on ERROR -> RECOVERING -> IDLE
    """

    def __init__(self, config: Optional[JarvisConfig] = None):
        self.config = config or JarvisConfig()
        self.state = JarvisState.STOPPED
        self._status = JarvisStatus()
        self._lock = threading.RLock()
        self._start_time: Optional[float] = None
        self._subsystems: Dict[str, Any] = {}
        self._subsystem_healthy: Dict[str, bool] = {}
        self._event_listeners: Dict[str, List[Callable]] = {}
        self._error_history: List[Dict[str, Any]] = []
        self._max_errors: int = 100
        self._recovery_attempts: int = 0
        self._diagnostics_thread: Optional[threading.Thread] = None
        self._diagnostics_running = False

        os.makedirs(self.config.data_dir, exist_ok=True)

    # ------------------------------------------------------------------ #
    # Lifecycle
    # ------------------------------------------------------------------ #

    def start(self) -> bool:
        with self._lock:
            if self.state not in (JarvisState.STOPPED, JarvisState.ERROR):
                logger.warning("Jarvis already running (state=%s)", self.state.value)
                return False
            self.state = JarvisState.STARTING
            self._start_time = time.time()
        logger.info("Jarvis Runtime starting...")
        try:
            self._init_subsystems()
            self.state = JarvisState.IDLE
            self._start_diagnostics()
            self._emit("jarvis.started", {"version": self._status.version})
            logger.info("Jarvis Runtime started successfully")
            return True
        except Exception as e:
            self.state = JarvisState.ERROR
            self._record_error("startup", str(e))
            logger.error("Jarvis Runtime failed to start: %s", e)
            return False

    def shutdown(self) -> None:
        with self._lock:
            self.state = JarvisState.SHUTDOWN
        logger.info("Jarvis Runtime shutting down...")
        self._stop_diagnostics()
        for name, sub in list(self._subsystems.items()):
            try:
                if hasattr(sub, "shutdown"):
                    sub.shutdown()
            except Exception as e:
                logger.warning("Subsystem '%s' shutdown error: %s", name, e)
        self._subsystems.clear()
        self._emit("jarvis.shutdown", {})
        logger.info("Jarvis Runtime shut down")

    def sleep(self) -> bool:
        with self._lock:
            if self.state != JarvisState.IDLE:
                return False
            self.state = JarvisState.SLEEPING
        self._emit("jarvis.sleep", {})
        logger.info("Jarvis sleeping")
        return True

    def wake(self) -> bool:
        with self._lock:
            if self.state != JarvisState.SLEEPING:
                return False
            self.state = JarvisState.IDLE
        self._emit("jarvis.wake", {})
        logger.info("Jarvis woke up")
        return True

    def pause(self) -> bool:
        with self._lock:
            if self.state not in (JarvisState.IDLE, JarvisState.LISTENING, JarvisState.ACTIVE):
                return False
            self.state = JarvisState.PAUSED
        self._emit("jarvis.paused", {})
        return True

    def resume(self) -> bool:
        with self._lock:
            if self.state != JarvisState.PAUSED:
                return False
            self.state = JarvisState.IDLE
        self._emit("jarvis.resumed", {})
        return True

    # ------------------------------------------------------------------ #
    # State management
    # ------------------------------------------------------------------ #

    def set_state(self, state: JarvisState) -> None:
        old = self.state
        with self._lock:
            self.state = state
        if state == JarvisState.LISTENING:
            self._status.listening_since = time.time()
        if state == JarvisState.IDLE:
            self._status.last_activity = time.time()
            self._status.listening_since = None
        self._emit("jarvis.state_changed", {"from": old.value, "to": state.value})

    def get_status(self) -> JarvisStatus:
        with self._lock:
            self._status.state = self.state
            if self._start_time:
                self._status.uptime_seconds = time.time() - self._start_time
            self._status.subsystem_status = dict(self._subsystem_healthy)
            return self._status

    def is_available(self) -> bool:
        return self.state in (
            JarvisState.IDLE, JarvisState.LISTENING,
            JarvisState.ACTIVE, JarvisState.SPEAKING,
        )

    # ------------------------------------------------------------------ #
    # Subsystem management
    # ------------------------------------------------------------------ #

    def register_subsystem(self, name: str, instance: Any) -> None:
        with self._lock:
            self._subsystems[name] = instance
            self._subsystem_healthy[name] = True
        logger.debug("Registered subsystem: %s", name)

    def get_subsystem(self, name: str) -> Optional[Any]:
        with self._lock:
            return self._subsystems.get(name)

    def subsystem_healthy(self, name: str, healthy: bool) -> None:
        with self._lock:
            self._subsystem_healthy[name] = healthy

    def _init_subsystems(self) -> None:
        from jarvis.voice import JarvisVoiceEngine
        from jarvis.wakeword import JarvisWakeWordEngine
        from jarvis.conversation import ConversationEngine
        from jarvis.modes import ModeManager
        from jarvis.presence import PresenceEngine
        from jarvis.suggestions import SuggestionEngine
        from jarvis.notifications import NotificationIntelligence
        from jarvis.mission import MissionEngine
        from jarvis.briefing import DailyBriefing
        from jarvis.persona import PersonaEngine
        from jarvis.commands import VoiceCommandRegistry
        from jarvis.permissions import JarvisPermissionLayer
        from jarvis.accessibility import AccessibilityEngine

        if self.config.enable_voice:
            self.register_subsystem("voice", JarvisVoiceEngine(self))
        if self.config.enable_wake_word:
            self.register_subsystem("wakeword", JarvisWakeWordEngine(self))
        if self.config.enable_presence:
            self.register_subsystem("presence", PresenceEngine(self))
        if self.config.enable_suggestions:
            self.register_subsystem("suggestions", SuggestionEngine(self))
        if self.config.enable_notification_intel:
            self.register_subsystem("notifications", NotificationIntelligence(self))
        if self.config.enable_mission:
            self.register_subsystem("mission", MissionEngine(self))
        if self.config.enable_briefing:
            self.register_subsystem("briefing", DailyBriefing(self))
        if self.config.enable_persona:
            self.register_subsystem("persona", PersonaEngine(self))
        if self.config.enable_accessibility:
            self.register_subsystem("accessibility", AccessibilityEngine(self))

        self.register_subsystem("conversation", ConversationEngine(self))
        self.register_subsystem("modes", ModeManager(self))
        self.register_subsystem("commands", VoiceCommandRegistry(self))
        self.register_subsystem("permissions", JarvisPermissionLayer(self))

    # ------------------------------------------------------------------ #
    # Events
    # ------------------------------------------------------------------ #

    def on(self, event: str, handler: Callable) -> None:
        with self._lock:
            if event not in self._event_listeners:
                self._event_listeners[event] = []
            self._event_listeners[event].append(handler)

    def off(self, event: str, handler: Callable) -> None:
        with self._lock:
            handlers = self._event_listeners.get(event, [])
            if handler in handlers:
                handlers.remove(handler)

    def _emit(self, event: str, data: Dict[str, Any]) -> None:
        handlers = list(self._event_listeners.get(event, []))
        for handler in handlers:
            try:
                handler(event, data)
            except Exception as e:
                logger.warning("Event handler error for '%s': %s", event, e)

    # ------------------------------------------------------------------ #
    # Error handling & recovery
    # ------------------------------------------------------------------ #

    def _record_error(self, source: str, message: str) -> None:
        entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "source": source,
            "message": message,
        }
        with self._lock:
            self._error_history.append(entry)
            if len(self._error_history) > self._max_errors:
                self._error_history = self._error_history[-self._max_errors:]
            self._status.error_count += 1
            self._status.last_error = f"[{source}] {message}"

    def recover(self) -> bool:
        with self._lock:
            if self.state != JarvisState.ERROR:
                return False
            self.state = JarvisState.RECOVERING
        logger.info("Jarvis attempting recovery (%d/%d)...",
                     self._recovery_attempts + 1, self.config.recovery_attempts)
        try:
            self._init_subsystems()
            self.state = JarvisState.IDLE
            self._recovery_attempts = 0
            logger.info("Jarvis recovered successfully")
            self._emit("jarvis.recovered", {})
            return True
        except Exception as e:
            self._recovery_attempts += 1
            self._record_error("recovery", str(e))
            if self._recovery_attempts >= self.config.recovery_attempts:
                self.state = JarvisState.ERROR
                logger.error("Jarvis recovery failed after %d attempts", self._recovery_attempts)
                return False
            return self.recover()

    # ------------------------------------------------------------------ #
    # Diagnostics
    # ------------------------------------------------------------------ #

    def _start_diagnostics(self) -> None:
        self._diagnostics_running = True
        self._diagnostics_thread = threading.Thread(
            target=self._diagnostics_loop, daemon=True, name="jarvis-diag"
        )
        self._diagnostics_thread.start()

    def _stop_diagnostics(self) -> None:
        self._diagnostics_running = False

    def _diagnostics_loop(self) -> None:
        while self._diagnostics_running:
            try:
                for name, sub in list(self._subsystems.items()):
                    try:
                        if hasattr(sub, "health_check"):
                            healthy = sub.health_check()
                            self.subsystem_healthy(name, healthy)
                    except Exception as e:
                        self.subsystem_healthy(name, False)
                        logger.warning("Subsystem '%s' health check failed: %s", name, e)
                time.sleep(self.config.diagnostics_interval)
            except Exception:
                break

    def run_diagnostics(self) -> Dict[str, Any]:
        results = {}
        for name, sub in list(self._subsystems.items()):
            try:
                if hasattr(sub, "health_check"):
                    results[name] = sub.health_check()
                else:
                    results[name] = True
            except Exception as e:
                results[name] = f"Error: {e}"
        return {
            "state": self.state.value,
            "uptime": time.time() - self._start_time if self._start_time else 0,
            "subsystems": results,
            "errors": len(self._error_history),
            "recovery_attempts": self._recovery_attempts,
        }

    # ------------------------------------------------------------------ #
    # Convenience
    # ------------------------------------------------------------------ #

    def __repr__(self) -> str:
        return f"JarvisRuntime(state={self.state.value}, uptime={self._status.uptime_seconds:.0f}s)"


_jarvis_instance: Optional[JarvisRuntime] = None


def get_jarvis_runtime() -> JarvisRuntime:
    global _jarvis_instance
    if _jarvis_instance is None:
        _jarvis_instance = JarvisRuntime()
    return _jarvis_instance
