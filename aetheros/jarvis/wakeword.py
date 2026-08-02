"""Jarvis Wake Word Engine — Custom wake phrase detection.

Supports:
- Custom wake phrases (e.g. "Jarvis", "Aether", "Computer", "Assistant")
- User-defined wake words
- Offline detection (preferred)
- Multiple wake phrases simultaneously
"""

from __future__ import annotations

import enum
import json
import logging
import os
import re
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

logger = logging.getLogger(__name__)


@dataclass
class WakeWord:
    phrase: str
    sensitivity: float = 0.7
    enabled: bool = True
    custom: bool = False
    offline_only: bool = True
    created_at: float = field(default_factory=time.time)


@dataclass
class WakeWordConfig:
    enabled: bool = True
    phrases: List[str] = field(default_factory=lambda: ["jarvis", "aether", "assistant", "computer"])
    sensitivity: float = 0.7
    require_offline: bool = True
    detection_timeout: float = 5.0
    cooldown_seconds: float = 2.0
    custom_phrases_file: str = ""
    energy_threshold: float = 3000.0


class DetectionMethod(enum.Enum):
    OFFLINE_PORCUPINE = "porcupine"
    OFFLINE_POCKETSPHINX = "pocketsphinx"
    OFFLINE_PREFIX = "prefix_match"
    ONLINE_CLOUD = "cloud"
    FALLBACK_TEXT = "text_match"


@dataclass
class DetectionResult:
    detected: bool
    phrase: str = ""
    confidence: float = 0.0
    method: DetectionMethod = DetectionMethod.FALLBACK_TEXT
    audio_position_ms: float = 0.0
    utterance_id: str = ""


class JarvisWakeWordEngine:
    """Wake word engine with offline-first detection.

    Supports multiple wake phrases with sensitivity controls,
    cooldown to prevent re-triggering, and custom user phrases.
    """

    def __init__(self, runtime, config: Optional[WakeWordConfig] = None):
        from jarvis.runtime import JarvisRuntime
        self._runtime: JarvisRuntime = runtime
        self.config = config or WakeWordConfig()
        self._wake_words: List[WakeWord] = []
        self._listening = False
        self._last_detection: float = 0.0
        self._callbacks: List[Callable[[str], None]] = []
        self._detection_thread: Optional[threading.Thread] = None
        self._lock = threading.RLock()
        self._detector: Optional[Any] = None
        self._method = DetectionMethod.FALLBACK_TEXT

        self._load_custom_phrases()
        self._init_default_phrases()

    def _init_default_phrases(self) -> None:
        for phrase in self.config.phrases:
            self.add_wake_word(phrase)

    def _load_custom_phrases(self) -> None:
        if not self.config.custom_phrases_file:
            paths = [
                Path(self._runtime.config.data_dir) / "wake_words.json",
                Path.home() / ".aetheros" / "jarvis" / "wake_words.json",
            ]
            for p in paths:
                if p.exists():
                    self.config.custom_phrases_file = str(p)
                    break
        if self.config.custom_phrases_file:
            try:
                with open(self.config.custom_phrases_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    for entry in data:
                        self.add_wake_word(
                            phrase=entry.get("phrase", ""),
                            sensitivity=entry.get("sensitivity", 0.7),
                            custom=True,
                        )
            except Exception as e:
                logger.warning("Failed to load custom wake words: %s", e)

    def add_wake_word(self, phrase: str, sensitivity: Optional[float] = None,
                      custom: bool = False) -> None:
        phrase = phrase.strip().lower()
        if not phrase:
            return
        with self._lock:
            for ww in self._wake_words:
                if ww.phrase == phrase:
                    return
            self._wake_words.append(WakeWord(
                phrase=phrase,
                sensitivity=sensitivity or self.config.sensitivity,
                custom=custom,
            ))
        logger.info("Added wake word: '%s' (custom=%s)", phrase, custom)

    def remove_wake_word(self, phrase: str) -> bool:
        with self._lock:
            before = len(self._wake_words)
            self._wake_words = [w for w in self._wake_words if w.phrase != phrase]
            return len(self._wake_words) < before

    def get_wake_words(self) -> List[Dict[str, Any]]:
        with self._lock:
            return [
                {"phrase": w.phrase, "sensitivity": w.sensitivity,
                 "enabled": w.enabled, "custom": w.custom}
                for w in self._wake_words
            ]

    def detect(self, audio: Optional[bytes] = None, text: Optional[str] = None) -> DetectionResult:
        now = time.time()
        if now - self._last_detection < self.config.cooldown_seconds:
            return DetectionResult(detected=False)

        if self._detector and audio:
            try:
                result = self._detector.detect(audio)
                if result and result.get("detected"):
                    phrase = result.get("phrase", "")
                    confidence = result.get("confidence", 0.0)
                    if confidence >= self._get_sensitivity(phrase):
                        self._last_detection = now
                        return DetectionResult(
                            detected=True, phrase=phrase,
                            confidence=confidence,
                            method=DetectionMethod.OFFLINE_PORCUPINE,
                        )
            except Exception as e:
                logger.debug("Wake word detector error: %s", e)

        if text:
            return self._detect_text(text)

        return DetectionResult(detected=False)

    def _detect_text(self, text: str) -> DetectionResult:
        text_lower = text.strip().lower()
        best_confidence = 0.0
        best_phrase = ""

        with self._lock:
            for ww in self._wake_words:
                if not ww.enabled:
                    continue
                phrase = ww.phrase.lower()
                sensitivity = ww.sensitivity

                confidence = self._compute_text_match(text_lower, phrase)
                if confidence > best_confidence and confidence >= sensitivity:
                    best_confidence = confidence
                    best_phrase = ww.phrase

        if best_phrase:
            self._last_detection = time.time()
            return DetectionResult(
                detected=True, phrase=best_phrase,
                confidence=best_confidence,
                method=DetectionMethod.FALLBACK_TEXT,
            )
        return DetectionResult(detected=False)

    def _compute_text_match(self, text: str, phrase: str) -> float:
        text = text.lower()
        phrase = phrase.lower()

        if phrase in text:
            return 1.0

        words = text.split()
        phrase_words = phrase.split()
        if len(phrase_words) <= len(words):
            matched = sum(1 for pw in phrase_words if pw in words)
            ratio = matched / len(phrase_words)
            start_sequence = all(
                i < len(words) and words[i] == phrase_words[i]
                for i in range(len(phrase_words))
            )
            if start_sequence:
                ratio = max(ratio, 0.8)
            return ratio

        return 0.0

    def _get_sensitivity(self, phrase: str) -> float:
        with self._lock:
            for ww in self._wake_words:
                if ww.phrase == phrase:
                    return ww.sensitivity
        return self.config.sensitivity

    def listen_for_wake_word(self, callback: Callable[[str], None]) -> None:
        self._callbacks.append(callback)
        if not self._listening:
            self._start_detection()

    def _start_detection(self) -> None:
        self._listening = True
        logger.info("Wake word detection started (phrases: %s)",
                    [w.phrase for w in self._wake_words])

    def stop_detection(self) -> None:
        self._listening = False
        logger.info("Wake word detection stopped")

    def notify_detected(self, phrase: str) -> None:
        logger.info("Wake word detected: '%s'", phrase)
        for cb in self._callbacks:
            try:
                cb(phrase)
            except Exception as e:
                logger.error("Wake word callback error: %s", e)

    def save_custom_phrases(self) -> bool:
        custom = [w for w in self._wake_words if w.custom]
        if not custom:
            return True
        path = Path(self._runtime.config.data_dir) / "wake_words.json"
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            with open(str(path), "w", encoding="utf-8") as f:
                json.dump([
                    {"phrase": w.phrase, "sensitivity": w.sensitivity}
                    for w in custom
                ], f, indent=2)
            logger.info("Saved %d custom wake words to %s", len(custom), path)
            return True
        except Exception as e:
            logger.error("Failed to save custom wake words: %s", e)
            return False

    def health_check(self) -> bool:
        return len(self._wake_words) > 0

    def shutdown(self) -> None:
        self.stop_detection()
        self.save_custom_phrases()
        self._wake_words.clear()
        self._callbacks.clear()
        logger.info("Wake word engine shut down")
