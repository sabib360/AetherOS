"""Memory Engine — personal, workspace, agent, project, temporary, long-term."""

from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timedelta
from typing import Any, Optional

from aetheros_knowledge.store import KnowledgeStore
from aetheros_knowledge.models import MemoryEntry, MemoryType

logger = logging.getLogger(__name__)


class MemoryEngine:
    def __init__(self, store: KnowledgeStore):
        self.store = store
        self._auto_confirm = False
        self._pending_preferences: list[dict] = []

    # --- Personal Memory ---
    def remember_personal(self, key: str, value: Any,
                           tags: list[str] = None,
                           importance: float = 0.7) -> MemoryEntry:
        return self._store_memory(MemoryType.PERSONAL, key, value, tags, importance)

    def recall_personal(self, key: str) -> Optional[MemoryEntry]:
        return self.store.get_memory(key, MemoryType.PERSONAL)

    def list_personal(self) -> list[MemoryEntry]:
        return self.store.list_memory(MemoryType.PERSONAL)

    def forget_personal(self, key: str):
        self.store.delete_memory(key, MemoryType.PERSONAL)

    # --- Workspace Memory ---
    def remember_workspace(self, key: str, value: Any,
                            tags: list[str] = None,
                            importance: float = 0.6) -> MemoryEntry:
        return self._store_memory(MemoryType.WORKSPACE, key, value, tags, importance)

    def recall_workspace(self, key: str) -> Optional[MemoryEntry]:
        return self.store.get_memory(key, MemoryType.WORKSPACE)

    def list_workspace(self) -> list[MemoryEntry]:
        return self.store.list_memory(MemoryType.WORKSPACE)

    # --- Agent Memory ---
    def remember_agent(self, key: str, value: Any,
                        agent_id: str = "",
                        tags: list[str] = None,
                        importance: float = 0.5) -> MemoryEntry:
        return self._store_memory(MemoryType.AGENT, key, value, tags,
                                   importance, scope=agent_id)

    def recall_agent(self, key: str, agent_id: str = "") -> Optional[MemoryEntry]:
        entries = self.store.list_memory(MemoryType.AGENT, scope=agent_id)
        for e in entries:
            if e.key == key:
                return e
        return None

    def list_agent_memories(self, agent_id: str = "") -> list[MemoryEntry]:
        return self.store.list_memory(MemoryType.AGENT, scope=agent_id)

    # --- Project Memory ---
    def remember_project(self, key: str, value: Any,
                          project_id: str = "",
                          tags: list[str] = None,
                          importance: float = 0.6) -> MemoryEntry:
        return self._store_memory(MemoryType.PROJECT, key, value, tags,
                                   importance, scope=project_id)

    def recall_project(self, key: str, project_id: str = "") -> Optional[MemoryEntry]:
        entries = self.store.list_memory(MemoryType.PROJECT, scope=project_id)
        for e in entries:
            if e.key == key:
                return e
        return None

    def list_project_memories(self, project_id: str = "") -> list[MemoryEntry]:
        return self.store.list_memory(MemoryType.PROJECT, scope=project_id)

    # --- Temporary Memory ---
    def remember_temporary(self, key: str, value: Any,
                            ttl_seconds: int = 3600,
                            tags: list[str] = None) -> MemoryEntry:
        return self._store_memory(MemoryType.TEMPORARY, key, value, tags,
                                   0.3, ttl_seconds=ttl_seconds)

    def recall_temporary(self, key: str) -> Optional[MemoryEntry]:
        entry = self.store.get_memory(key, MemoryType.TEMPORARY)
        if entry and entry.expires_at:
            try:
                exp = datetime.fromisoformat(entry.expires_at.replace("Z", "+00:00"))
                if exp < datetime.utcnow():
                    self.store.delete_memory(key, MemoryType.TEMPORARY)
                    return None
            except Exception:
                pass
        return entry

    def cleanup_expired(self) -> int:
        entries = self.store.list_memory(MemoryType.TEMPORARY)
        now = datetime.utcnow()
        count = 0
        for e in entries:
            if e.expires_at:
                try:
                    exp = datetime.fromisoformat(e.expires_at.replace("Z", "+00:00"))
                    if exp < now:
                        self.store.delete_memory(e.key, MemoryType.TEMPORARY)
                        count += 1
                except Exception:
                    pass
        return count

    # --- Long-Term Memory ---
    def remember_longterm(self, key: str, value: Any,
                           tags: list[str] = None,
                           importance: float = 0.8) -> MemoryEntry:
        return self._store_memory(MemoryType.LONG_TERM, key, value, tags, importance)

    def recall_longterm(self, key: str) -> Optional[MemoryEntry]:
        return self.store.get_memory(key, MemoryType.LONG_TERM)

    def list_longterm(self) -> list[MemoryEntry]:
        return self.store.list_memory(MemoryType.LONG_TERM)

    # --- Combined ---
    def recall_all(self, key: str) -> list[MemoryEntry]:
        return self.store.search_memory(key)

    def search_all(self, query: str) -> list[MemoryEntry]:
        return self.store.search_memory(query)

    def clear_type(self, memory_type: MemoryType):
        self.store.clear_memory_type(memory_type)

    def clear_all(self):
        for mt in MemoryType:
            self.store.clear_memory_type(mt)

    def get_stats(self) -> dict:
        entries = []
        for mt in MemoryType:
            entries.extend(self.store.list_memory(mt))
        stats = {}
        for e in entries:
            mt = e.memory_type.value
            stats[mt] = stats.get(mt, 0) + 1
        return {"total": len(entries), "by_type": stats}

    def export_memory(self, memory_type: MemoryType = None) -> str:
        if memory_type:
            entries = self.store.list_memory(memory_type)
        else:
            entries = self.store.list_memory()
        data = []
        for e in entries:
            data.append({"key": e.key, "value": e.value,
                          "type": e.memory_type.value, "tags": e.tags,
                          "importance": e.importance})
        return json.dumps(data, indent=2, default=str)

    def import_memory(self, json_str: str) -> int:
        data = json.loads(json_str)
        count = 0
        for item in data:
            try:
                mt = MemoryType(item.get("type", "personal"))
                self._store_memory(mt, item["key"], item["value"],
                                    item.get("tags"), item.get("importance", 0.5))
                count += 1
            except Exception as e:
                logger.warning("Import memory error: %s", e)
        return count

    def backup(self) -> str:
        return self.export_memory()

    def restore(self, backup_json: str) -> int:
        return self.import_memory(backup_json)

    def reset(self):
        self.clear_all()

    # --- Auto Memory ---
    def enable_auto_memory(self):
        self._auto_confirm = True

    def disable_auto_memory(self):
        self._auto_confirm = False

    def suggest_preference(self, key: str, value: Any,
                            category: str = "preference") -> Optional[MemoryEntry]:
        if self._auto_confirm:
            return self.remember_personal(key, value,
                                           tags=[category], importance=0.6)
        self._pending_preferences.append({
            "key": key, "value": value, "category": category,
            "timestamp": datetime.utcnow().isoformat() + "Z",
        })
        return None

    def confirm_pending(self, index: int = -1) -> Optional[MemoryEntry]:
        if index >= 0 and index < len(self._pending_preferences):
            pref = self._pending_preferences.pop(index)
        elif self._pending_preferences:
            pref = self._pending_preferences.pop()
        else:
            return None
        return self.remember_personal(pref["key"], pref["value"],
                                       tags=[pref["category"]], importance=0.6)

    def reject_pending(self, index: int = -1):
        if index >= 0 and index < len(self._pending_preferences):
            self._pending_preferences.pop(index)
        elif self._pending_preferences:
            self._pending_preferences.pop()

    def get_pending(self) -> list[dict]:
        return list(self._pending_preferences)

    # --- Internal ---
    def _store_memory(self, memory_type: MemoryType, key: str,
                       value: Any, tags: list[str] = None,
                       importance: float = 0.5,
                       scope: str = "",
                       ttl_seconds: int = None) -> MemoryEntry:
        existing = self.store.get_memory(key, memory_type)
        mid = existing.id if existing else str(uuid.uuid4())
        now = datetime.utcnow().isoformat() + "Z"
        expires = None
        if ttl_seconds:
            expires = (datetime.utcnow() + timedelta(seconds=ttl_seconds)
                       ).isoformat() + "Z"
        entry = MemoryEntry(
            id=mid, memory_type=memory_type, key=str(key),
            value=value, scope=scope,
            tags=tags or [], importance=importance,
            ttl_seconds=ttl_seconds,
            created_at=existing.created_at if existing else now,
            updated_at=now, expires_at=expires)
        self.store.save_memory(entry)
        return entry
