"""
AetherOS Kernel — AI Operating System Layer

The kernel is the central orchestrator that boots, coordinates, and manages
all AI components. It delegates to existing Aetheros infrastructure
(AIAgent, tool registry, cron) while adding structured lifecycle management,
event-driven communication, planning, and execution control.

Usage:
    from kernel import Kernel

    config = KernelConfig(
        enable_scheduler=True,
        enable_telemetry=True,
    )
    kernel = Kernel(config)
    kernel.boot()

    # Use kernel services
    plan = kernel.planner.create_plan("Deploy the application")
    kernel.executor.run_agent(agent, "Build the project")

    kernel.shutdown()
"""

from __future__ import annotations

import logging
import os
import signal
import threading
import time
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from kernel.event_bus import EventBus, EventTopics
from kernel.lifecycle import (
    LifecycleManager,
    ServiceRegistration,
    ComponentState,
)
from kernel.registry import AgentRegistry, ComponentEntry
from kernel.scheduler import KernelScheduler
from kernel.planner import Planner, PlanStatus
from kernel.executor import Executor
from kernel.router import Router
from kernel.workspace import WorkspaceManager
from kernel.context import ContextManager
from kernel.permissions import PermissionManager
from kernel.task_graph import TaskGraph
from kernel.telemetry import TelemetryCollector
from kernel.state_manager import StateManager

logger = logging.getLogger(__name__)


@dataclass
class KernelConfig:
    """Configuration for the AetherOS Kernel.

    Attributes:
        enable_scheduler: Start the background scheduler
        enable_telemetry: Collect execution metrics
        enable_state_persistence: Persist kernel state to disk
        enable_event_bus: Enable the event bus
        auto_discover_components: Auto-register tools/plugins/MCP
        state_save_interval: Seconds between automatic state saves
        health_check_interval: Seconds between health checks
        verbose: Enable verbose kernel logging
        state_dir: Custom state directory path
    """
    enable_scheduler: bool = True
    enable_telemetry: bool = True
    enable_state_persistence: bool = True
    enable_event_bus: bool = True
    auto_discover_components: bool = True
    state_save_interval: float = 30.0
    health_check_interval: float = 30.0
    verbose: bool = False
    state_dir: Optional[str] = None


class Kernel:
    """The AetherOS Kernel — central orchestrator for AI components.

    Manages the complete lifecycle of all kernel services. Provides
    a unified entry point for interacting with the AetherOS runtime.

    Usage:
        kernel = Kernel()
        kernel.boot()

        # The kernel is now running. Use its subsystems:
        kernel.planner      # Planning engine
        kernel.executor     # Execution engine
        kernel.registry     # Component registry
        kernel.scheduler    # Background job scheduler
        # ... etc

        kernel.shutdown()
    """

    def __init__(self, config: KernelConfig = None):
        self.config = config or KernelConfig()
        self._booted = False
        self._shutdown_flag = False
        self._boot_time: Optional[float] = None

        # Core infrastructure (always created)
        self.event_bus = EventBus() if self.config.enable_event_bus else None
        self.lifecycle = LifecycleManager(self.event_bus)
        self.registry = AgentRegistry(self.event_bus)
        self.router = Router(self.event_bus)

        # High-level services (conditionally created)
        self.planner = Planner(self.event_bus)
        self.executor = Executor(self.event_bus)
        self.scheduler = KernelScheduler(self.event_bus)
        self.workspace = WorkspaceManager(self.event_bus)
        self.context = ContextManager(self.event_bus)
        self.permissions = PermissionManager(self.event_bus)
        self.telemetry = TelemetryCollector(self.event_bus) if self.config.enable_telemetry else None
        self.state = StateManager(
            self.event_bus,
            state_dir=self.config.state_dir,
        ) if self.config.enable_state_persistence else None

        # Kernel runtime
        self._state_save_timer: Optional[threading.Timer] = None
        self._discovery_complete = False

    # ------------------------------------------------------------------
    # Bootstrap
    # ------------------------------------------------------------------

    def boot(self) -> None:
        """Boot the kernel: register services, start lifecycles, discover components.

        This is the main entry point to start the kernel. After boot(),
        all kernel services are available.
        """
        if self._booted:
            logger.warning("Kernel: already booted")
            return

        self._boot_time = time.time()
        logger.info("AetherOS Kernel booting...")

        # 1. Register core kernel services with the lifecycle manager
        self._register_core_services()

        # 2. Register event bus listeners for internal wiring
        self._wire_event_listeners()

        # 3. Start all lifecycle services
        self.lifecycle.start()

        # 4. Auto-discover existing Aetheros components
        if self.config.auto_discover_components:
            self._discover_components()

        # 5. Load persisted state
        if self.state:
            self.state.load()

        # 6. Start background services
        if self.config.enable_scheduler and self.scheduler:
            self.scheduler.start()
            self.scheduler.add_existing_cron_jobs()

        # 7. Start periodic state saves
        if self.state and self.config.state_save_interval > 0:
            self._start_state_save_timer()

        # 8. Install signal handlers for graceful shutdown
        self._install_signal_handlers()

        self._booted = True
        boot_duration = time.time() - self._boot_time
        logger.info(
            "AetherOS Kernel booted in %.2fs: "
            "%d services, %d tools, %d workspaces",
            boot_duration,
            len(self.lifecycle.get_all()),
            len(self.registry.find(kind="tool")),
            len(self.workspace.list_workspaces()),
        )

        if self.event_bus:
            self.event_bus.emit(EventTopics.LIFECYCLE_STARTED, {
                "boot_time": boot_duration,
                "services": list(self.lifecycle.get_all().keys()),
            })

    def _register_core_services(self) -> None:
        """Register all kernel modules as lifecycle-managed services."""
        services = [
            ServiceRegistration(
                name="event_bus",
                description="Kernel event system",
                health_fn=lambda: self.event_bus is not None,
            ),
            ServiceRegistration(
                name="registry",
                description="Component discovery registry",
                health_fn=lambda: len(self.registry.list_tools()) > 0,
            ),
            ServiceRegistration(
                name="planner",
                description="Goal-to-plan conversion engine",
                dependencies=["registry"],
            ),
            ServiceRegistration(
                name="executor",
                description="Agent and tool execution engine",
                dependencies=["registry"],
            ),
            ServiceRegistration(
                name="router",
                description="Request routing to handlers",
            ),
            ServiceRegistration(
                name="context",
                description="Shared context across agents",
            ),
            ServiceRegistration(
                name="workspace",
                description="Workspace and session management",
            ),
            ServiceRegistration(
                name="permissions",
                description="Centralized permission checking",
            ),
        ]

        # Add optional services
        if self.scheduler:
            services.append(ServiceRegistration(
                name="scheduler",
                description="Background job scheduler",
                stop_fn=lambda s: self.scheduler.stop(),
                health_fn=lambda: self.scheduler.is_healthy(),
            ))
        if self.telemetry:
            services.append(ServiceRegistration(
                name="telemetry",
                description="Metrics and telemetry collector",
                stop_fn=lambda s: self.telemetry.shutdown(),
            ))
        if self.state:
            services.append(ServiceRegistration(
                name="state_manager",
                description="Kernel state persistence and recovery",
                stop_fn=lambda s: self.state.shutdown(),
                health_fn=lambda: self.state._state_file.exists(),
            ))

        for svc in services:
            self.lifecycle.register(svc)

    def _wire_event_listeners(self) -> None:
        """Connect internal event listeners for routing and telemetry."""
        if not self.event_bus:
            return

        # Track execution errors
        self.event_bus.subscribe(
            EventTopics.AGENT_ERROR,
            lambda e: self.telemetry and self.telemetry.record_error(
                "agent", e.data.get("error", "unknown"),
            ),
            description="agent_error_telemetry",
        )

        # Track tool executions
        self.event_bus.subscribe(
            EventTopics.TOOL_STARTED,
            lambda e: self.telemetry and self.telemetry.increment(
                "tool.calls", {"tool": e.data.get("tool_name", "unknown")},
            ),
            description="tool_call_telemetry",
        )

        # Track task events
        self.event_bus.subscribe(
            EventTopics.TASK_COMPLETED,
            lambda e: self.state and self.state.set(
                f"tasks.{e.data.get('plan_id', '?')}.completed",
                time.time(),
            ),
            description="task_completed_state",
        )

        # System error tracking
        self.event_bus.subscribe(
            EventTopics.SYSTEM_ERROR,
            lambda e: self.telemetry and self.telemetry.record_error(
                "system", e.data.get("error", "unknown"),
                labels={"component": e.data.get("component", "?")},
            ),
            description="system_error_telemetry",
        )

    # ------------------------------------------------------------------
    # Component discovery
    # ------------------------------------------------------------------

    def _discover_components(self) -> None:
        """Auto-discover existing Aetheros infrastructure."""
        if self._discovery_complete:
            return

        logger.info("Kernel: discovering components...")

        # Discover tools from the existing tool registry
        tool_count = self.registry.discover_from_tool_registry()

        # Discover plugins
        plugin_count = self.registry.discover_from_plugins()

        # Discover MCP servers
        mcp_count = self.registry.discover_from_mcp()

        # Integrate with existing file safety system
        self.permissions.integrate_file_safety()

        self._discovery_complete = True

        logger.info(
            "Kernel: discovered %d tools, %d plugins, %d MCP servers",
            tool_count, plugin_count, mcp_count,
        )

    def rediscover_components(self) -> Dict[str, int]:
        """Re-run component discovery (useful after plugin/tool changes)."""
        self._discovery_complete = False
        self.registry = AgentRegistry(self.event_bus)
        counts = self.registry.discover_all()
        self.permissions.integrate_file_safety()
        return counts

    # ------------------------------------------------------------------
    # Shutdown
    # ------------------------------------------------------------------

    def shutdown(self) -> None:
        """Gracefully shut down all kernel services."""
        if self._shutdown_flag:
            return
        self._shutdown_flag = True

        logger.info("Kernel: shutting down...")

        if self.event_bus:
            self.event_bus.emit(EventTopics.SYSTEM_SHUTDOWN, source="kernel")

        # Stop state save timer
        if self._state_save_timer:
            self._state_save_timer.cancel()

        # Final state persist
        if self.state:
            self.state.persist(force=True)
            self.state.shutdown()

        # Stop scheduler
        if self.scheduler:
            self.scheduler.stop()

        # Stop workspace sessions
        self.workspace.shutdown()

        # Stop lifecycle manager
        self.lifecycle.shutdown()

        # Shut down event bus last
        if self.event_bus:
            self.event_bus.shutdown()

        uptime = time.time() - (self._boot_time or time.time())
        logger.info("AetherOS Kernel shut down (uptime: %.1fs)", uptime)

    def is_running(self) -> bool:
        """Check if the kernel is booted and not shutting down."""
        return self._booted and not self._shutdown_flag

    # ------------------------------------------------------------------
    # State management
    # ------------------------------------------------------------------

    def _start_state_save_timer(self) -> None:
        """Start periodic state persistence."""
        import threading

        def _save_loop():
            while not self._shutdown_flag and self.state:
                time.sleep(self.config.state_save_interval)
                try:
                    self.state.persist()
                except Exception as exc:
                    logger.debug("Kernel: periodic state save failed: %s", exc)

        thread = threading.Thread(target=_save_loop, daemon=True,
                                 name="kernel-state-save")
        thread.start()

    # ------------------------------------------------------------------
    # Signal handling
    # ------------------------------------------------------------------

    def _install_signal_handlers(self) -> None:
        """Install signal handlers for graceful shutdown."""
        def _handle_signal(signum, frame):
            sig_name = signal.Signals(signum).name
            logger.info("Kernel: received %s, shutting down...", sig_name)
            self.shutdown()

        try:
            signal.signal(signal.SIGINT, _handle_signal)
            signal.signal(signal.SIGTERM, _handle_signal)
        except (ValueError, RuntimeError):
            # May not be on main thread
            pass

    # ------------------------------------------------------------------
    # Health & status
    # ------------------------------------------------------------------

    def health(self) -> Dict[str, Any]:
        """Return kernel health status."""
        return {
            "booted": self._booted,
            "running": self.is_running(),
            "uptime_seconds": time.time() - (self._boot_time or time.time()),
            "services": self.lifecycle.health_summary(),
            "registry": self.registry.snapshot(),
            "components": len(self.lifecycle.get_all()),
        }

    def status(self) -> Dict[str, Any]:
        """Return comprehensive kernel status."""
        return {
            "kernel": {
                "booted": self._booted,
                "running": self.is_running(),
                "uptime_seconds": (time.time() - self._boot_time)
                if self._boot_time else 0,
            },
            "services": self.lifecycle.health_summary(),
            "registry": self.registry.snapshot(),
            "planner": {
                "active_plans": len(self.planner.list_plans()),
                "pending_plans": len(self.planner.list_plans(status=PlanStatus.APPROVED)),
            },
            "scheduler": self.scheduler.get_stats() if self.scheduler else {},
            "executor": self.executor.get_stats(),
            "workspace": self.workspace.stats(),
            "permissions": self.permissions.get_stats(),
            "telemetry": self.telemetry.summary() if self.telemetry else {},
        }
