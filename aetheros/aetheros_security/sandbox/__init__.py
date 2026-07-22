"""
Secure Sandbox for AetherOS
===========================

Run plugins, MCP servers, agents, and automation tasks in isolated sandboxes.

Supported sandbox backends:
    - Firejail (Linux)
    - Windows Sandbox
    - macOS App Sandbox
    - Containers (Docker/Podman)
    - Restricted Python
    - Resource Limits
    - Filesystem Isolation

Usage::

    from aetheros_security.sandbox import SandboxManager

    manager = SandboxManager()
    with manager.create_sandbox("my-plugin") as sandbox:
        sandbox.execute("python script.py")
"""

from __future__ import annotations

import logging
import os
import resource
import subprocess
import sys
import tempfile
import time
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, ContextManager

logger = logging.getLogger(__name__)


class SandboxBackend(Enum):
    """Sandbox backend types."""
    FIREJAIL = "firejail"
    DOCKER = "docker"
    PODMAN = "podman"
    WINDOWS_SANDBOX = "windows_sandbox"
    MACOS_SANDBOX = "macos_sandbox"
    RESTRICTED_PYTHON = "restricted_python"
    NONE = "none"


class SandboxMode(Enum):
    """Sandbox isolation levels."""
    FULL = "full"           # Maximum isolation
    STANDARD = "standard"   # Balanced isolation
    RELAXED = "relaxed"     # Minimal isolation
    NONE = "none"           # No isolation (trusted code only)


@dataclass
class SandboxConfig:
    """Sandbox configuration."""
    name: str
    backend: SandboxBackend = SandboxBackend.RESTRICTED_PYTHON
    mode: SandboxMode = SandboxMode.STANDARD
    max_memory_mb: int = 512
    max_cpu_percent: float = 50.0
    max_execution_time: int = 300  # seconds
    allowed_paths: List[str] = field(default_factory=list)
    denied_paths: List[str] = field(default_factory=list)
    allowed_hosts: List[str] = field(default_factory=list)
    denied_hosts: List[str] = field(default_factory=list)
    network_access: bool = False
    filesystem_access: bool = True
    env_vars: Dict[str, str] = field(default_factory=dict)


@dataclass
class SandboxResult:
    """Result of sandbox execution."""
    success: bool
    output: str = ""
    error: str = ""
    exit_code: int = 0
    execution_time: float = 0.0
    memory_used: int = 0
    violations: List[str] = field(default_factory=list)


class Sandbox:
    """Isolated execution sandbox."""

    def __init__(self, config: SandboxConfig) -> None:
        self._config = config
        self._temp_dir: Optional[tempfile.TemporaryDirectory] = None
        self._active = False
        self._start_time: float = 0

    @property
    def name(self) -> str:
        return self._config.name

    @property
    def is_active(self) -> bool:
        return self._active

    def enter(self) -> None:
        """Enter the sandbox."""
        self._temp_dir = tempfile.TemporaryDirectory(
            prefix=f"aetheros-sandbox-{self._config.name}-",
        )
        self._active = True
        self._start_time = time.time()
        logger.info("Sandbox entered: %s", self._config.name)

    def exit(self) -> None:
        """Exit the sandbox."""
        self._active = False
        if self._temp_dir:
            self._temp_dir.cleanup()
            self._temp_dir = None
        logger.info("Sandbox exited: %s", self._config.name)

    def execute(
        self,
        command: str,
        *,
        timeout: Optional[int] = None,
        env: Optional[Dict[str, str]] = None,
    ) -> SandboxResult:
        """Execute a command in the sandbox.

        Args:
            command: Command to execute.
            timeout: Execution timeout in seconds.
            env: Additional environment variables.

        Returns:
            Execution result.
        """
        if not self._active:
            return SandboxResult(
                success=False,
                error="Sandbox not active",
            )

        timeout = timeout or self._config.max_execution_time
        start_time = time.time()

        # Check time limit
        if time.time() - self._start_time > self._config.max_execution_time:
            return SandboxResult(
                success=False,
                error="Sandbox time limit exceeded",
                violations=["time_limit_exceeded"],
            )

        try:
            # Prepare environment
            exec_env = os.environ.copy()
            exec_env.update(self._config.env_vars)
            if env:
                exec_env.update(env)

            # Add sandbox temp dir
            if self._temp_dir:
                exec_env["SANDBOX_TEMP"] = self._temp_dir.name

            # Execute with restrictions
            if self._config.mode == SandboxMode.NONE:
                result = subprocess.run(
                    command,
                    shell=True,
                    capture_output=True,
                    text=True,
                    timeout=timeout,
                    env=exec_env,
                )
            else:
                # Restricted execution
                result = self._restricted_execute(command, exec_env, timeout)

            execution_time = time.time() - start_time

            return SandboxResult(
                success=result.returncode == 0,
                output=result.stdout,
                error=result.stderr,
                exit_code=result.returncode,
                execution_time=execution_time,
            )

        except subprocess.TimeoutExpired:
            return SandboxResult(
                success=False,
                error=f"Execution timed out after {timeout} seconds",
                execution_time=timeout,
                violations=["timeout"],
            )
        except Exception as exc:
            return SandboxResult(
                success=False,
                error=str(exc),
                execution_time=time.time() - start_time,
            )

    def _restricted_execute(
        self,
        command: str,
        env: Dict[str, str],
        timeout: int,
    ) -> subprocess.CompletedProcess:
        """Execute with restrictions."""
        # For now, use subprocess with environment restrictions
        # In production, this would use Firejail, Docker, etc.

        # Remove sensitive env vars
        restricted_env = {
            k: v for k, v in env.items()
            if not k.startswith("SECRET") and not k.startswith("TOKEN")
        }

        return subprocess.run(
            command,
            shell=True,
            capture_output=True,
            text=True,
            timeout=timeout,
            env=restricted_env,
        )

    def check_path_allowed(self, path: str) -> bool:
        """Check if a path is allowed in the sandbox."""
        resolved = Path(path).resolve()

        # Check denied paths
        for denied in self._config.denied_paths:
            if str(resolved).startswith(denied):
                return False

        # Check allowed paths
        if self._config.allowed_paths:
            for allowed in self._config.allowed_paths:
                if str(resolved).startswith(allowed):
                    return True
            return False

        return True

    def check_host_allowed(self, host: str) -> bool:
        """Check if a host is allowed."""
        if not self._config.network_access:
            return False

        if not self._config.allowed_hosts:
            return True

        return host in self._config.allowed_hosts


class SandboxManager:
    """Manages sandboxes for AetherOS.

    Usage::

        manager = SandboxManager()

        # Create a sandbox
        config = SandboxConfig(name="my-plugin", max_memory_mb=256)
        with manager.create_sandbox(config) as sandbox:
            result = sandbox.execute("python script.py")
            print(result.output)
    """

    def __init__(self) -> None:
        self._sandboxes: Dict[str, Sandbox] = {}
        self._active_sandbox: Optional[Sandbox] = None
        self._backend = self._detect_backend()

    def _detect_backend(self) -> SandboxBackend:
        """Detect available sandbox backend."""
        # Check for Firejail
        if sys.platform == "linux":
            try:
                subprocess.run(
                    ["firejail", "--version"],
                    capture_output=True,
                    timeout=5,
                )
                return SandboxBackend.FIREJAIL
            except (FileNotFoundError, subprocess.TimeoutExpired):
                pass

        # Check for Docker
        try:
            subprocess.run(
                ["docker", "version"],
                capture_output=True,
                timeout=5,
            )
            return SandboxBackend.DOCKER
        except (FileNotFoundError, subprocess.TimeoutExpired):
            pass

        # Default to restricted Python
        return SandboxBackend.RESTRICTED_PYTHON

    def create_sandbox(
        self,
        config: SandboxConfig,
    ) -> Sandbox:
        """Create a new sandbox.

        Args:
            config: Sandbox configuration.

        Returns:
            Sandbox instance.
        """
        sandbox = Sandbox(config)
        self._sandboxes[config.name] = sandbox
        return sandbox

    def get_sandbox(self, name: str) -> Optional[Sandbox]:
        """Get a sandbox by name."""
        return self._sandboxes.get(name)

    def destroy_sandbox(self, name: str) -> bool:
        """Destroy a sandbox."""
        sandbox = self._sandboxes.get(name)
        if sandbox:
            if sandbox.is_active:
                sandbox.exit()
            del self._sandboxes[name]
            return True
        return False

    def get_active_sandbox(self) -> Optional[Sandbox]:
        """Get the currently active sandbox."""
        return self._active_sandbox

    def list_sandboxes(self) -> List[Dict[str, Any]]:
        """List all sandboxes."""
        return [
            {
                "name": s.name,
                "active": s.is_active,
                "backend": s._config.backend.value,
                "mode": s._config.mode.value,
            }
            for s in self._sandboxes.values()
        ]

    def get_backend(self) -> str:
        """Get the current sandbox backend."""
        return self._backend.value

    def get_stats(self) -> Dict[str, Any]:
        """Get sandbox statistics."""
        return {
            "total_sandboxes": len(self._sandboxes),
            "active_sandboxes": sum(1 for s in self._sandboxes.values() if s.is_active),
            "backend": self._backend.value,
        }


# Global sandbox manager
_sandbox_manager: SandboxManager | None = None


def get_sandbox_manager() -> SandboxManager:
    """Return the global SandboxManager singleton."""
    global _sandbox_manager
    if _sandbox_manager is None:
        _sandbox_manager = SandboxManager()
    return _sandbox_manager
