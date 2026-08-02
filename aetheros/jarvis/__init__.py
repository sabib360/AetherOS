"""AetherOS Jarvis Runtime — Proactive AI Operating System.

Jarvis transforms AetherOS from a passive assistant into a proactive,
context-aware, voice-enabled AI that observes, understands, reasons,
plans, speaks, assists, automates, remembers, and coordinates.

Architecture::

    jarvis/
        __init__.py          Package exports
        runtime.py           Core Jarvis Runtime (lifecycle, health, diagnostics)
        voice.py             Voice Engine (STT, TTS, streaming wake word)
        wakeword.py          Custom wake word engine
        conversation.py      Natural conversation engine (context carry-over, follow-ups)
        modes.py             Conversation modes (voice, text, mixed, continuous, PTT, hands-free)
        proactive.py         Proactive Intelligence (observe, understand, suggest)
        briefing.py          Daily Briefing system
        mission.py           Mission Mode (goal -> plan -> approve -> execute -> report)
        notifications.py     Notification Intelligence (summarize, prioritize, group, mute)
        persona.py           Voice personalization and emotion/tone adaptation
        presence.py          Presence detection integration
        suggestions.py       Smart suggestion engine
        commands.py          Voice commands registry
        permissions.py       Permission layer (approvals for system changes)
        accessibility.py     Accessibility support
        testing/             Comprehensive test suite
"""

from __future__ import annotations

from jarvis.runtime import (
    JarvisRuntime,
    JarvisConfig,
    JarvisState,
    JarvisStatus,
    get_jarvis_runtime,
)
from jarvis.voice import (
    JarvisVoiceEngine,
    VoiceConfig,
    VoicePersonality,
    VoiceOutput,
)
from jarvis.wakeword import (
    JarvisWakeWordEngine,
    WakeWordConfig,
    WakeWord,
)
from jarvis.conversation import (
    ConversationEngine,
    ConversationContext,
    ConversationTurn,
    ConversationSummary,
)
from jarvis.modes import (
    ModeManager,
    ConversationMode,
    InteractionMode,
)
from jarvis.proactive import (
    ProactiveEngine,
    Observation,
    ProactiveSuggestion,
    ContextSnapshot,
)
from jarvis.briefing import (
    DailyBriefing,
    BriefingSection,
    BriefingConfig,
)
from jarvis.mission import (
    MissionEngine,
    Mission,
    MissionStep,
    MissionStatus,
)
from jarvis.notifications import (
    NotificationIntelligence,
    NotificationSummary,
    NotificationGroup,
)
from jarvis.persona import (
    PersonaEngine,
    VoiceProfile,
    ToneProfile,
)
from jarvis.presence import (
    PresenceEngine,
    PresenceState,
    ActivityLevel,
)
from jarvis.suggestions import (
    SuggestionEngine,
    Suggestion,
    SuggestionCategory,
)
from jarvis.commands import (
    VoiceCommandRegistry,
    VoiceCommand,
)
from jarvis.permissions import (
    JarvisPermissionLayer,
    PermissionRequest,
)
from jarvis.accessibility import (
    AccessibilityEngine,
    AccessibilityConfig,
)

__all__ = [
    "JarvisRuntime", "JarvisConfig", "JarvisState", "JarvisStatus", "get_jarvis_runtime",
    "JarvisVoiceEngine", "VoiceConfig", "VoicePersonality", "VoiceOutput",
    "JarvisWakeWordEngine", "WakeWordConfig", "WakeWord",
    "ConversationEngine", "ConversationContext", "ConversationTurn", "ConversationSummary",
    "ModeManager", "ConversationMode", "InteractionMode",
    "ProactiveEngine", "Observation", "ProactiveSuggestion", "ContextSnapshot",
    "DailyBriefing", "BriefingSection", "BriefingConfig",
    "MissionEngine", "Mission", "MissionStep", "MissionStatus",
    "NotificationIntelligence", "NotificationSummary", "NotificationGroup",
    "PersonaEngine", "VoiceProfile", "ToneProfile",
    "PresenceEngine", "PresenceState", "ActivityLevel",
    "SuggestionEngine", "Suggestion", "SuggestionCategory",
    "VoiceCommandRegistry", "VoiceCommand",
    "JarvisPermissionLayer", "PermissionRequest",
    "AccessibilityEngine", "AccessibilityConfig",
]
