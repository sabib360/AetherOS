"""
Observability for AetherOS
==========================

Structured logging, metrics, health checks, diagnostics, crash reports.

Usage::

    from aetheros_production.observability import HealthChecker, DiagnosticsManager

    checker = HealthChecker()
    health = checker.get_full_health_status()

    diagnostics = DiagnosticsManager()
    report = diagnostics.run_diagnostics()
"""

from __future__ import annotations

import json
import logging
import os
import platform
import time
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


class HealthStatus(Enum):
    """Health check status."""
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"
    UNKNOWN = "unknown"


@dataclass
class HealthCheck:
    """A health check result."""
    name: str
    status: HealthStatus
    message: str = ""
    latency_ms: float = 0.0
    details: Dict[str, Any] = field(default_factory=dict)
    timestamp: float = 0.0


@dataclass
class Metric:
    """A metric data point."""
    name: str
    value: float
    unit: str
    tags: Dict[str, str] = field(default_factory=dict)
    timestamp: float = 0.0


@dataclass
class CrashReport:
    """A crash report."""
    crash_id: str
    timestamp: float
    error_type: str
    error_message: str
    stack_trace: str = ""
    system_info: Dict[str, Any] = field(default_factory=dict)
    context: Dict[str, Any] = field(default_factory=dict)


class HealthChecker:
    """Performs health checks for AetherOS components.

    Usage::

        checker = HealthChecker()

        # Get full health status
        health = checker.get_full_health_status()

        # Check specific component
        result = checker.check_component("agent")
    """

    def __init__(self) -> None:
        self._checks: Dict[str, callable] = {
            "system": self._check_system,
            "agent": self._check_agent,
            "plugins": self._check_plugins,
            "memory": self._check_memory,
            "tools": self._check_tools,
            "gateway": self._check_gateway,
            "workflows": self._check_workflows,
            "voice": self._check_voice,
            "knowledge": self._check_knowledge,
        }

    def get_full_health_status(self) -> Dict[str, Any]:
        """Get health status of all components."""
        results = {}
        overall_status = HealthStatus.HEALTHY

        for name, check_fn in self._checks.items():
            try:
                result = check_fn()
                results[name] = result
                if result.status == HealthStatus.UNHEALTHY:
                    overall_status = HealthStatus.UNHEALTHY
                elif result.status == HealthStatus.DEGRADED and overall_status == HealthStatus.HEALTHY:
                    overall_status = HealthStatus.DEGRADED
            except Exception as exc:
                results[name] = HealthCheck(
                    name=name,
                    status=HealthStatus.UNKNOWN,
                    message=str(exc),
                    timestamp=time.time(),
                )

        return {
            "status": overall_status.value,
            "timestamp": time.time(),
            "components": {
                name: {
                    "status": check.status.value,
                    "message": check.message,
                    "latency_ms": check.latency_ms,
                }
                for name, check in results.items()
            },
        }

    def check_component(self, component: str) -> HealthCheck:
        """Check health of a specific component."""
        check_fn = self._checks.get(component)
        if not check_fn:
            return HealthCheck(
                name=component,
                status=HealthStatus.UNKNOWN,
                message=f"Unknown component: {component}",
            )
        return check_fn()

    def _check_system(self) -> HealthCheck:
        """Check system health."""
        start = time.time()

        try:
            import psutil
            cpu = psutil.cpu_percent(interval=0.1)
            memory = psutil.virtual_memory()

            status = HealthStatus.HEALTHY
            if cpu > 90 or memory.percent > 90:
                status = HealthStatus.UNHEALTHY
            elif cpu > 70 or memory.percent > 70:
                status = HealthStatus.DEGRADED

            return HealthCheck(
                name="system",
                status=status,
                message=f"CPU: {cpu}%, Memory: {memory.percent}%",
                latency_ms=(time.time() - start) * 1000,
                details={
                    "cpu_percent": cpu,
                    "memory_percent": memory.percent,
                    "memory_available_gb": memory.available / (1024 ** 3),
                },
                timestamp=time.time(),
            )
        except ImportError:
            return HealthCheck(
                name="system",
                status=HealthStatus.UNKNOWN,
                message="psutil not available",
                timestamp=time.time(),
            )

    def _check_agent(self) -> HealthCheck:
        """Check agent health."""
        start = time.time()
        try:
            from run_agent import AIAgent
            return HealthCheck(
                name="agent",
                status=HealthStatus.HEALTHY,
                message="Agent module available",
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )
        except Exception as exc:
            return HealthCheck(
                name="agent",
                status=HealthStatus.UNHEALTHY,
                message=f"Agent unavailable: {exc}",
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )

    def _check_plugins(self) -> HealthCheck:
        """Check plugins health."""
        start = time.time()
        try:
            from extensions.manager import get_extension_manager
            manager = get_extension_manager()
            extensions = manager.list_extensions()
            health = manager.get_health_summary()

            status = HealthStatus.HEALTHY
            if health.get("error", 0) > 0:
                status = HealthStatus.DEGRADED

            return HealthCheck(
                name="plugins",
                status=status,
                message=f"{health.get('total', 0)} plugins, {health.get('error', 0)} errors",
                latency_ms=(time.time() - start) * 1000,
                details=health,
                timestamp=time.time(),
            )
        except Exception as exc:
            return HealthCheck(
                name="plugins",
                status=HealthStatus.UNKNOWN,
                message=str(exc),
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )

    def _check_memory(self) -> HealthCheck:
        """Check memory system health."""
        start = time.time()
        try:
            from agent.memory_manager import get_memory_manager
            return HealthCheck(
                name="memory",
                status=HealthStatus.HEALTHY,
                message="Memory system available",
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )
        except Exception as exc:
            return HealthCheck(
                name="memory",
                status=HealthStatus.UNKNOWN,
                message=str(exc),
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )

    def _check_tools(self) -> HealthCheck:
        """Check tools registry health."""
        start = time.time()
        try:
            from tools.registry import registry
            return HealthCheck(
                name="tools",
                status=HealthStatus.HEALTHY,
                message="Tool registry available",
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )
        except Exception as exc:
            return HealthCheck(
                name="tools",
                status=HealthStatus.UNHEALTHY,
                message=str(exc),
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )

    def _check_gateway(self) -> HealthCheck:
        """Check gateway health."""
        start = time.time()
        try:
            from gateway.run import GatewayRunner
            return HealthCheck(
                name="gateway",
                status=HealthStatus.HEALTHY,
                message="Gateway module available",
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )
        except Exception as exc:
            return HealthCheck(
                name="gateway",
                status=HealthStatus.UNKNOWN,
                message=str(exc),
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )

    def _check_workflows(self) -> HealthCheck:
        """Check workflows health."""
        start = time.time()
        try:
            from workflows.engine import WorkflowEngine
            return HealthCheck(
                name="workflows",
                status=HealthStatus.HEALTHY,
                message="Workflow engine available",
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )
        except Exception as exc:
            return HealthCheck(
                name="workflows",
                status=HealthStatus.UNKNOWN,
                message=str(exc),
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )

    def _check_voice(self) -> HealthCheck:
        """Check voice engine health."""
        start = time.time()
        try:
            from aetheros_voice import VoiceManager
            return HealthCheck(
                name="voice",
                status=HealthStatus.HEALTHY,
                message="Voice engine available",
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )
        except Exception as exc:
            return HealthCheck(
                name="voice",
                status=HealthStatus.UNKNOWN,
                message=str(exc),
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )

    def _check_knowledge(self) -> HealthCheck:
        """Check knowledge system health."""
        start = time.time()
        try:
            from aetheros_knowledge import KnowledgeManager
            return HealthCheck(
                name="knowledge",
                status=HealthStatus.HEALTHY,
                message="Knowledge system available",
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )
        except Exception as exc:
            return HealthCheck(
                name="knowledge",
                status=HealthStatus.UNKNOWN,
                message=str(exc),
                latency_ms=(time.time() - start) * 1000,
                timestamp=time.time(),
            )


class DiagnosticsManager:
    """Manages system diagnostics.

    Usage::

        diagnostics = DiagnosticsManager()
        report = diagnostics.run_diagnostics()
        diagnostics.export_diagnostics(report, "diagnostics.json")
    """

    def __init__(self) -> None:
        self._diagnostics_path = Path("diagnostics")

    def run_diagnostics(self) -> Dict[str, Any]:
        """Run full diagnostics."""
        logger.info("Running diagnostics")

        report = {
            "timestamp": time.time(),
            "system": self._get_system_info(),
            "python": self._get_python_info(),
            "aetheros": self._get_aetheros_info(),
            "environment": self._get_environment_info(),
            "disk": self._get_disk_info(),
            "network": self._get_network_info(),
        }

        return report

    def _get_system_info(self) -> Dict[str, Any]:
        """Get system information."""
        import platform
        info = {
            "os": platform.system(),
            "os_version": platform.version(),
            "architecture": platform.machine(),
            "hostname": platform.node(),
        }

        try:
            import psutil
            info["cpu_count"] = psutil.cpu_count()
            info["memory_total_gb"] = psutil.virtual_memory().total / (1024 ** 3)
        except ImportError:
            pass

        return info

    def _get_python_info(self) -> Dict[str, Any]:
        """Get Python information."""
        import sys
        return {
            "version": sys.version,
            "implementation": sys.implementation.name,
            "executable": sys.executable,
        }

    def _get_aetheros_info(self) -> Dict[str, Any]:
        """Get AetherOS information."""
        try:
            from aetheros_constants import get_aetheros_home
            home = get_aetheros_home()
            return {
                "home": str(home),
                "version": "1.0.0",
                "config_exists": (home / "config.yaml").exists(),
            }
        except Exception:
            return {"error": "Could not retrieve AetherOS info"}

    def _get_environment_info(self) -> Dict[str, Any]:
        """Get environment information."""
        return {
            "pythonpath": os.environ.get("PYTHONPATH", ""),
            "path_length": len(os.environ.get("PATH", "").split(os.pathsep)),
            "shell": os.environ.get("SHELL", os.environ.get("COMSPEC", "")),
        }

    def _get_disk_info(self) -> Dict[str, Any]:
        """Get disk information."""
        try:
            import shutil
            usage = shutil.disk_usage("/")
            return {
                "total_gb": usage.total / (1024 ** 3),
                "used_gb": usage.used / (1024 ** 3),
                "free_gb": usage.free / (1024 ** 3),
            }
        except Exception:
            return {"error": "Could not retrieve disk info"}

    def _get_network_info(self) -> Dict[str, Any]:
        """Get network information."""
        try:
            import socket
            hostname = socket.gethostname()
            return {
                "hostname": hostname,
                "internet": self._check_internet(),
            }
        except Exception:
            return {"error": "Could not retrieve network info"}

    def _check_internet(self) -> bool:
        """Check internet connectivity."""
        try:
            import urllib.request
            urllib.request.urlopen("https://www.google.com", timeout=5)
            return True
        except Exception:
            return False

    def export_diagnostics(self, report: Dict[str, Any], output_path: str) -> bool:
        """Export diagnostics report."""
        try:
            with open(output_path, "w") as f:
                json.dump(report, f, indent=2)
            return True
        except Exception as exc:
            logger.error("Failed to export diagnostics: %s", exc)
            return False


class CrashReporter:
    """Manages crash reports."""

    def __init__(self) -> None:
        self._crash_dir = Path("crash_reports")
        self._crash_dir.mkdir(exist_ok=True)

    def report_crash(
        self,
        error_type: str,
        error_message: str,
        stack_trace: str = "",
        context: Optional[Dict[str, Any]] = None,
    ) -> str:
        """Report a crash."""
        import uuid

        crash_id = str(uuid.uuid4())[:8]
        timestamp = time.time()

        report = CrashReport(
            crash_id=crash_id,
            timestamp=timestamp,
            error_type=error_type,
            error_message=error_message,
            stack_trace=stack_trace,
            system_info=self._get_system_info(),
            context=context or {},
        )

        # Save crash report
        report_path = self._crash_dir / f"crash_{crash_id}.json"
        with open(report_path, "w") as f:
            json.dump({
                "crash_id": report.crash_id,
                "timestamp": report.timestamp,
                "error_type": report.error_type,
                "error_message": report.error_message,
                "stack_trace": report.stack_trace,
                "system_info": report.system_info,
                "context": report.context,
            }, f, indent=2)

        logger.error("Crash reported: %s - %s", error_type, error_message)
        return crash_id

    def _get_system_info(self) -> Dict[str, Any]:
        """Get system info for crash report."""
        import platform
        return {
            "os": platform.system(),
            "os_version": platform.version(),
            "python": platform.python_version(),
            "architecture": platform.machine(),
        }

    def list_crash_reports(self) -> List[Dict[str, Any]]:
        """List all crash reports."""
        reports = []
        for report_file in sorted(self._crash_dir.glob("crash_*.json"), reverse=True):
            try:
                with open(report_file) as f:
                    reports.append(json.load(f))
            except Exception:
                pass
        return reports[:100]  # Last 100 reports

    def clear_crash_reports(self) -> int:
        """Clear all crash reports."""
        count = 0
        for report_file in self._crash_dir.glob("crash_*.json"):
            report_file.unlink()
            count += 1
        return count


# Global instances
_health_checker: Optional[HealthChecker] = None
_diagnostics_manager: Optional[DiagnosticsManager] = None
_crash_reporter: Optional[CrashReporter] = None


def get_health_checker() -> HealthChecker:
    """Return the global HealthChecker singleton."""
    global _health_checker
    if _health_checker is None:
        _health_checker = HealthChecker()
    return _health_checker


def get_diagnostics_manager() -> DiagnosticsManager:
    """Return the global DiagnosticsManager singleton."""
    global _diagnostics_manager
    if _diagnostics_manager is None:
        _diagnostics_manager = DiagnosticsManager()
    return _diagnostics_manager


def get_crash_reporter() -> CrashReporter:
    """Return the global CrashReporter singleton."""
    global _crash_reporter
    if _crash_reporter is None:
        _crash_reporter = CrashReporter()
    return _crash_reporter
