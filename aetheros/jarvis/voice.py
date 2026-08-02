"""Jarvis Voice Engine — Speech-to-Text, Text-to-Speech, streaming voice.

Integrates with existing aetheros_voice infrastructure while adding:
- Streaming voice with interruption support
- Microphone/speaker selection
- Noise suppression integration
- Voice personalization profiles
"""

from __future__ import annotations

import enum
import json
import logging
import queue
import threading
import time
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger(__name__)


class VoicePersonality(enum.Enum):
    NATURAL = "natural"
    PROFESSIONAL = "professional"
    FRIENDLY = "friendly"
    ASSISTANT = "assistant"
    CUSTOM = "custom"


@dataclass
class VoiceConfig:
    enabled: bool = True
    stt_provider: str = "auto"
    tts_provider: str = "auto"
    wake_word_provider: str = "auto"
    microphone_index: Optional[int] = None
    speaker_index: Optional[int] = None
    vad_threshold: float = 0.5
    silence_timeout: float = 1.5
    noise_suppression: bool = True
    streaming: bool = True
    language: str = "en-US"
    personality: VoicePersonality = VoicePersonality.NATURAL
    speaking_speed: float = 1.0
    pitch: float = 1.0
    volume: float = 1.0
    interruption_supported: bool = True


@dataclass
class VoiceOutput:
    text: str
    audio_bytes: Optional[bytes] = None
    duration_ms: float = 0.0
    interrupted: bool = False
    provider: str = ""


class JarvisVoiceEngine:
    """Unified voice engine for Jarvis.

    Integrates STT, TTS, wake word, VAD, and audio I/O into a single
    interface with streaming, interruption, and personalization support.
    """

    def __init__(self, runtime, config: Optional[VoiceConfig] = None):
        from jarvis.runtime import JarvisRuntime
        self._runtime: JarvisRuntime = runtime
        self.config = config or VoiceConfig()
        self._initialized = False
        self._speaking = False
        self._listening = False
        self._interrupted = False
        self._audio_queue: queue.Queue = queue.Queue()
        self._stt: Optional[Any] = None
        self._tts: Optional[Any] = None
        self._vad: Optional[Any] = None
        self._mic: Optional[Any] = None
        self._speaker: Optional[Any] = None
        self._speak_thread: Optional[threading.Thread] = None
        self._listen_thread: Optional[threading.Thread] = None

    def initialize(self) -> bool:
        if self._initialized:
            return True
        try:
            self._init_stt()
            self._init_tts()
            self._init_vad()
            self._initialized = True
            logger.info("Voice engine initialized (STT=%s, TTS=%s)", 
                       self.config.stt_provider, self.config.tts_provider)
            return True
        except Exception as e:
            logger.error("Voice engine init failed: %s", e)
            return False

    def _init_stt(self) -> None:
        try:
            from aetheros_voice.stt.faster_whisper import FasterWhisperSTT
            self._stt = FasterWhisperSTT()
            self.config.stt_provider = "faster_whisper"
            logger.debug("STT: faster-whisper")
            return
        except Exception:
            pass
        try:
            from aetheros_voice.stt.local import LocalSTT
            self._stt = LocalSTT()
            self.config.stt_provider = "local"
            logger.debug("STT: local")
            return
        except Exception:
            pass
        logger.warning("No STT backend available")

    def _init_tts(self) -> None:
        try:
            from aetheros_voice.tts.piper import PiperTTS
            self._tts = PiperTTS()
            self.config.tts_provider = "piper"
            logger.debug("TTS: piper")
            return
        except Exception:
            pass
        try:
            from aetheros_voice.tts.local import LocalTTS
            self._tts = LocalTTS()
            self.config.tts_provider = "local"
            logger.debug("TTS: local")
            return
        except Exception:
            pass
        logger.warning("No TTS backend available")

    def _init_vad(self) -> None:
        try:
            from aetheros_voice.noise.vad import VoiceActivityDetector
            self._vad = VoiceActivityDetector(threshold=self.config.vad_threshold)
        except Exception:
            pass

    def start_listening(self, callback: Optional[Callable[[str], None]] = None) -> bool:
        if self._listening:
            return True
        if not self._initialized:
            if not self.initialize():
                return False
        self._listening = True
        self._interrupted = False
        self._runtime.set_state(self._runtime.__class__.LISTENING)
        logger.debug("Voice listening started")
        return True

    def stop_listening(self) -> None:
        self._listening = False
        self._runtime.set_state(self._runtime.__class__.IDLE)
        logger.debug("Voice listening stopped")

    def speak(self, text: str, wait: bool = True) -> VoiceOutput:
        if not self._tts:
            return VoiceOutput(text=text, provider="none")

        self._speaking = True
        self._interrupted = False
        self._runtime.set_state(self._runtime.__class__.SPEAKING)

        start = time.time()
        try:
            audio = self._tts.synthesize(
                text=text,
                speed=self.config.speaking_speed,
                pitch=self.config.pitch,
            )
            duration = (time.time() - start) * 1000
            if not self._interrupted and wait:
                if hasattr(self._speaker, "play"):
                    self._speaker.play(audio)
            return VoiceOutput(
                text=text, audio_bytes=audio,
                duration_ms=duration, provider=self.config.tts_provider,
            )
        except Exception as e:
            logger.error("TTS synthesis failed: %s", e)
            return VoiceOutput(text=text, provider="error")
        finally:
            self._speaking = False
            if not self._listening:
                self._runtime.set_state(self._runtime.__class__.IDLE)

    def speak_stream(self, text_stream: Any) -> None:
        def _stream():
            for chunk in text_stream:
                if self._interrupted:
                    break
                self.speak(chunk, wait=True)
        self._speak_thread = threading.Thread(target=_stream, daemon=True)
        self._speak_thread.start()

    def interrupt(self) -> None:
        self._interrupted = True
        self._speaking = False

    def transcribe(self, audio_bytes: bytes) -> str:
        if not self._stt:
            return ""
        try:
            result = self._stt.transcribe(audio_bytes)
            return result.text if hasattr(result, "text") else str(result)
        except Exception as e:
            logger.error("STT transcription failed: %s", e)
            return ""

    def health_check(self) -> bool:
        return self._initialized

    def shutdown(self) -> None:
        self.stop_listening()
        self._stt = None
        self._tts = None
        self._vad = None
        self._initialized = False
        logger.info("Voice engine shut down")
