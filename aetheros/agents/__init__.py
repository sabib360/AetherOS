"""AetherOS Agent Ecosystem — multi-agent system with marketplace, collaboration, and dashboard.

Subpackages:
    models      — AgentConfig, enums, supporting dataclasses
    store       — SQLite-backed persistent agent registry
    manager     — CRUD, import/export, backup/restore
    permissions — Tool-level access control
    runtime     — Multi-agent lifecycle (Hermes AIAgent instances)
    collaboration — Inter-agent delegation, messaging, voting
    dashboard   — Status monitoring and Rich-based display
    marketplace — Agent catalog, install, ratings
    wizard      — 11-step interactive agent creation
    cli         — CLI command handlers for aetheros agent *
    web         — JSON API for browser dashboard
"""

from __future__ import annotations

from agents.models import AgentConfig, AgentStatus
from agents.manager import AgentManager
from agents.runtime import AgentRuntime
from agents import store

__all__ = [
    "AgentConfig",
    "AgentStatus",
    "AgentManager",
    "AgentRuntime",
    "store",
]


def init_agent_system() -> None:
    """Initialize the agent system (call once at startup)."""
    store.init_db()


def list_all_agents() -> list[AgentConfig]:
    mgr = AgentManager()
    return mgr.list(include_disabled=True)


def get_agent(agent_id: str) -> AgentConfig | None:
    mgr = AgentManager()
    return mgr.get(agent_id)


def create_agent(name: str, role: str = "general_assistant", **kwargs) -> AgentConfig:
    config = AgentConfig(name=name, role=role, **kwargs)
    mgr = AgentManager()
    return mgr.create(config)
