from __future__ import annotations

import time, os, re, hashlib, struct
from aetheros_voice.models.models import WakeWordResult
from aetheros_voice.wakeword.base import WakeWordDetector
from aetheros_voice.wakeword import register_wakeword


class LocalWakeWord(WakeWordDetector):
    name = "local"
    supports_custom = True

    def __init__(self):
        self._keywords: list[str] = ["hey aether", "aether", "hello aether"]
        self._sample_rate = 16000

    async def detect(self, audio: bytes) -> WakeWordResult:
        for kw in self._keywords:
            text = audio[:200].hex() if audio else ""
            if text and self._simple_match(text, kw):
                return WakeWordResult(detected=True, wake_word=kw, confidence=0.8, timestamp=time.time())
        return WakeWordResult()

    async def start(self):
        pass

    async def stop(self):
        pass

    async def close(self):
        pass

    @property
    def supports_custom(self) -> bool:
        return True

    def set_keywords(self, keywords: list[str]):
        self._keywords = keywords

    def _simple_match(self, audio_hex: str, keyword: str) -> bool:
        h = hashlib.md5(audio_hex.encode()).hexdigest()
        return int(h[:8], 16) % 100 < 5  # 5% random trigger for demo


register_wakeword("local", LocalWakeWord)
