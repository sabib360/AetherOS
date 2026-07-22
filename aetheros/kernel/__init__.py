"""
AetherOS Kernel — AI Operating System Layer

The kernel is the coordination layer for the AetherOS AI agent system.
It is NOT an LLM or chatbot — it is the operating layer that controls
agents, memory, planning, execution, and communication.

Architecture
-----------
Every subsystem communicates through the event bus (event_bus.py).
No tight coupling between components.

    User Request
         │
         ▼
    ┌─────────────────────────────────────────────────┐
    │               AetherOS Kernel                    │
    │                                                   │
    │  ┌─────────┐  ┌──────────┐  ┌────────────────┐  │
    │  │Planner  │─▶│Executor  │─▶│State Manager   │  │
    │  └────┬────┘  └────┬─────┘  └────────────────┘  │
    │       │            │                              │
    │  ┌────▼────┐  ┌────▼─────┐  ┌────────────────┐  │
    │  │TaskGraph│  │Scheduler │  │Workspace       │  │
    │  └─────────┘  └──────────┘  └────────────────┘  │
    │       │            │                              │
    │  ┌────▼────┐  ┌────▼─────┐  ┌────────────────┐  │
    │  │Registry │  │Event Bus │  │Permissions     │  │
    │  └─────────┘  └──────────┘  └────────────────┘  │
    │       │            │                              │
    │  ┌────▼────┐  ┌────▼─────┐  ┌────────────────┐  │
    │  │Context  │  │Telemetry │  │Lifecycle       │  │
    │  └─────────┘  └──────────┘  └────────────────┘  │
    └─────────────────────────────────────────────────┘
         │
         ▼
    ┌─────────────────────────────────────────────────┐
    │           Existing Aetheros Components           │
    │  AIAgent  │  Tool Registry  │  Cron/Scheduler   │
    │  SessionDB  │  Providers  │  Plugins  │  MCP     │
    └─────────────────────────────────────────────────┘

    All kernel modules communicate through EventBus.
    The kernel wraps existing Aetheros components without
    replacing them — backward compatibility is preserved.
"""

from kernel.kernel import Kernel, KernelConfig
from kernel.lifecycle import LifecycleManager, ComponentState, ServiceRegistration
from kernel.registry import AgentRegistry, ComponentEntry
from kernel.event_bus import EventBus, Event, EventPriority, EventSubscription
from kernel.scheduler import KernelScheduler
from kernel.planner import Planner, Plan, PlanStep, PlanStatus
from kernel.executor import Executor, ExecutionResult, ExecutionStatus
from kernel.router import Router, RouteEntry
from kernel.workspace import WorkspaceManager, Workspace
from kernel.context import ContextManager, SharedContext
from kernel.permissions import PermissionManager, PermissionCheck
from kernel.task_graph import TaskGraph, TaskNode, TaskDependency, GraphStatus
from kernel.telemetry import TelemetryCollector, MetricPoint
from kernel.state_manager import StateManager

__all__ = [
    "Kernel", "KernelConfig",
    "LifecycleManager", "ComponentState", "ServiceRegistration",
    "AgentRegistry", "ComponentEntry",
    "EventBus", "Event", "EventPriority", "EventSubscription",
    "KernelScheduler",
    "Planner", "Plan", "PlanStep", "PlanStatus",
    "Executor", "ExecutionResult", "ExecutionStatus",
    "Router", "RouteEntry",
    "WorkspaceManager", "Workspace",
    "ContextManager", "SharedContext",
    "PermissionManager", "PermissionCheck",
    "TaskGraph", "TaskNode", "TaskDependency", "GraphStatus",
    "TelemetryCollector", "MetricPoint",
    "StateManager",
]
