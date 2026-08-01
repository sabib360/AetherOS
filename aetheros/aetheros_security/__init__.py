"""
AetherOS Security OS
====================

Zero Trust Security Framework for AetherOS.

Architecture::

    aetheros_security/
        __init__.py          Package exports and version
        permissions/         Granular permission engine
        sandbox/             Secure sandbox execution
        secrets/             Secrets management (OS secure storage + vault)
        encryption/          Authenticated encryption (AES-GCM)
        ai_security/         AI-specific security
        audit/               Audit logging
        threat/              Threat detection
        rate_limit/          Rate limiting
        authentication/      Authentication (local, passwordless, OAuth, device, biometric)
        session/             Session management (signed, expiring, renewable)
        policy/              Declarative policy loading/validation
        privacy/             Privacy controls (offline, telemetry opt-in, export/delete)
        network/             Network security policy
        supply_chain/        Dependency/SBOM/signature verification
        dlp/                 Data loss prevention

Security Principles:
    - Zero Trust: No entity is trusted by default
    - Least Privilege: Minimum required permissions
    - Defense in Depth: Multiple security layers
    - Audit Everything: All actions are logged
    - Secure by Default: Safest option is default

Usage::

    from aetheros_security import SecurityManager

    sm = SecurityManager()
    sm.initialize()
"""

from __future__ import annotations

import logging
from typing import Final

logger = logging.getLogger(__name__)


def _resolve_version() -> str:
    """Resolve the installed AetherOS version from distribution metadata."""
    try:
        from importlib.metadata import version
        return version("aetheros")
    except Exception:
        pass
    try:
        from pathlib import Path
        _pyproject = Path(__file__).resolve().parent.parent.parent / "pyproject.toml"
        if _pyproject.exists():
            for line in _pyproject.read_text("utf-8").splitlines():
                if line.lstrip().startswith("version ="):
                    return line.split("=", 1)[1].strip().strip('"').strip("'")
    except Exception:
        pass
    return "0.0.0"


# Security version (single source of truth: installed distribution metadata)
__version__: Final[str] = _resolve_version()

# Zero Trust Constants
ZERO_TRUST_ENABLED: Final[bool] = True
DEFAULT_PERMISSION: Final[str] = "deny"
AUDIT_ALL_ACTIONS: Final[bool] = True

# Permission Categories
PERMISSION_CATEGORIES = {
    "filesystem": ["read", "write", "execute", "delete"],
    "clipboard": ["read", "write"],
    "browser": ["navigate", "interact", "extract"],
    "terminal": ["execute", "background"],
    "network": ["connect", "listen", "dns"],
    "camera": ["capture", "record"],
    "microphone": ["record", "listen"],
    "location": ["access"],
    "notifications": ["show", "manage"],
    "desktop": ["control", "screenshot"],
    "keyboard": ["input", "capture"],
    "mouse": ["control", "capture"],
    "voice": ["synthesize", "recognize"],
    "memory": ["read", "write", "delete"],
    "knowledge": ["read", "write", "search"],
    "cloud": ["upload", "download", "manage"],
    "git": ["read", "write", "push", "pull"],
    "docker": ["build", "run", "manage"],
    "ssh": ["connect", "execute"],
    "api": ["access", "manage"],
}

# Risk Levels
RISK_LEVELS = {
    "low": 1,
    "medium": 2,
    "high": 3,
    "critical": 4,
}

# Permission Durations
PERMISSION_DURATIONS = {
    "once": "Single use",
    "session": "Until session ends",
    "hour": "1 hour",
    "day": "24 hours",
    "week": "7 days",
    "month": "30 days",
    "permanent": "Until revoked",
}


def get_version() -> str:
    """Return the security version."""
    return __version__


def get_permission_categories() -> dict:
    """Return permission categories."""
    return dict(PERMISSION_CATEGORIES)


def get_risk_levels() -> dict:
    """Return risk levels."""
    return dict(RISK_LEVELS)


class SecurityManager:
    """Main security manager for AetherOS.

    Usage::

        sm = SecurityManager()
        sm.initialize()

        # Check permission
        allowed = sm.check_permission("filesystem:read", "my-plugin")

        # Request permission
        granted = sm.request_permission("network:connect", "my-plugin", reason="API access")

        # Load a declarative policy
        sm.load_policy("workspace", "policy.yaml")

        # Run a threat scan
        threats = sm.run_threat_detection()

        # Collect security diagnostics
        diagnostics = sm.run_diagnostics()

        # Attempt recovery of a security subsystem
        report = sm.recover("secrets")
    """

    def __init__(self) -> None:
        self._initialized = False
        self._zero_trust = ZERO_TRUST_ENABLED
        self._policies: dict = {}
        self._recovery_handlers: dict = {}

    def initialize(self) -> None:
        """Initialize the security system."""
        if self._initialized:
            return

        logger.info("Initializing AetherOS Security OS v%s", __version__)
        # Load built-in policy defaults so zero-trust posture applies even
        # before any user policy is loaded.
        from aetheros_security.policy import get_policy_manager
        get_policy_manager().load_policy("default", {
            "version": 1,
            "workspace": "default",
            "default_permission": "deny",
        })
        self._register_default_recovery_handlers()
        self._initialized = True

    def check_permission(
        self,
        permission: str,
        requester: str,
        **kwargs,
    ) -> bool:
        """Check if a permission is granted.

        Args:
            permission: Permission to check (e.g., "filesystem:read").
            requester: Who is requesting (plugin, agent, etc.).

        Returns:
            True if permission is granted.
        """
        # Per-workspace / per-agent policy takes precedence when provided.
        policy_name = kwargs.pop("policy", kwargs.pop("workspace", None))
        if policy_name:
            from aetheros_security.policy import get_policy_manager
            return get_policy_manager().check_permission(policy_name, permission)

        from aetheros_security.permissions import get_permission_engine
        engine = get_permission_engine()
        return engine.check(permission, requester, **kwargs)

    def request_permission(
        self,
        permission: str,
        requester: str,
        *,
        reason: str = "",
        duration: str = "session",
    ) -> bool:
        """Request a permission.

        Args:
            permission: Permission to request.
            requester: Who is requesting.
            reason: Why the permission is needed.
            duration: How long the permission should last.

        Returns:
            True if permission is granted.
        """
        from aetheros_security.permissions import get_permission_engine
        engine = get_permission_engine()
        return engine.request(permission, requester, reason=reason, duration=duration)

    def load_policy(self, name: str, source) -> dict:
        """Load a declarative security policy.

        Args:
            name: Policy name (workspace/agent identifier).
            source: Path or dict of policy content.

        Returns:
            The validated policy.
        """
        from aetheros_security.policy import get_policy_manager
        policy = get_policy_manager().load_policy(name, source)
        self._policies[name] = policy
        return policy

    def list_policies(self) -> list:
        """List loaded policies."""
        from aetheros_security.policy import get_policy_manager
        return get_policy_manager().get_loaded_policies()

    def get_audit_log(self, limit: int = 100) -> list:
        """Get recent audit log entries."""
        from aetheros_security.audit import get_audit_logger
        logger = get_audit_logger()
        return logger.get_recent(limit)

    def run_threat_detection(self, activity: list | None = None) -> list:
        """Run threat detection over recorded activity.

        Args:
            activity: Optional activity records. When omitted, the detector
                uses whatever it has recorded this process.

        Returns:
            List of threat alerts.
        """
        from aetheros_security.threat import get_threat_detector
        detector = get_threat_detector()
        if activity:
            for record in activity:
                detector.record_activity(**record)
        return detector.analyze_activity()

    def run_diagnostics(self) -> dict:
        """Run security diagnostics across all subsystems.

        Returns:
            Per-subsystem status report. ``True`` means healthy, strings are
            error descriptions, and ``None`` means the subsystem is
            unavailable.
        """
        results: dict = {
            "zero_trust": self._zero_trust,
            "version": __version__,
        }
        try:
            from aetheros_security.encryption import get_encryption_manager
            mgr = get_encryption_manager()
            probe = mgr.encrypt("diagnostics-probe")
            results["encryption"] = mgr.decrypt(probe) == "diagnostics-probe"
        except Exception as exc:
            results["encryption"] = f"failed: {exc}"

        try:
            from aetheros_security.secrets import get_secrets_manager
            results["secrets_backend"] = get_secrets_manager().backend.value
        except Exception as exc:
            results["secrets"] = f"failed: {exc}"

        try:
            from aetheros_security.sandbox import get_sandbox_manager
            results["sandbox_backend"] = get_sandbox_manager().get_backend()
        except Exception as exc:
            results["sandbox"] = f"failed: {exc}"

        try:
            from aetheros_security.permissions import get_permission_engine
            results["permissions"] = get_permission_engine().get_stats()
        except Exception as exc:
            results["permissions"] = f"failed: {exc}"

        try:
            from aetheros_security.audit import get_audit_logger
            results["audit"] = get_audit_logger().get_statistics()
        except Exception as exc:
            results["audit"] = f"failed: {exc}"

        try:
            from aetheros_security.supply_chain import get_supply_chain_manager
            results["supply_chain"] = get_supply_chain_manager().get_stats()
        except Exception as exc:
            results["supply_chain"] = f"failed: {exc}"

        try:
            from aetheros_security.privacy import get_privacy_manager
            results["privacy"] = get_privacy_manager().get_settings()
        except Exception as exc:
            results["privacy"] = f"failed: {exc}"

        return results

    def recover(self, subsystem: str) -> dict:
        """Attempt recovery of a security subsystem.

        Args:
            subsystem: One of the registered subsystems (``secrets``,
                ``encryption``, ``permissions``, ``audit``, ``sandbox``,
                ``authentication``, ``session``, ``policy``).

        Returns:
            A recovery report.
        """
        handler = self._recovery_handlers.get(subsystem)
        if handler is None:
            return {"subsystem": subsystem, "ok": False, "error": "unknown subsystem"}
        return handler()

    def _register_default_recovery_handlers(self) -> None:
        def _recover_secrets() -> dict:
            try:
                from aetheros_security.secrets import get_secrets_manager
                get_secrets_manager()
                return {"subsystem": "secrets", "ok": True, "action": "validated backend"}
            except Exception as exc:
                return {"subsystem": "secrets", "ok": False, "error": str(exc)}

        def _recover_encryption() -> dict:
            try:
                from aetheros_security.encryption import get_encryption_manager
                mgr = get_encryption_manager()
                probe = mgr.encrypt("recovery-probe")
                ok = mgr.decrypt(probe) == "recovery-probe"
                return {"subsystem": "encryption", "ok": ok, "action": "probe roundtrip"}
            except Exception as exc:
                return {"subsystem": "encryption", "ok": False, "error": str(exc)}

        def _recover_permissions() -> dict:
            try:
                from aetheros_security.permissions import get_permission_engine
                get_permission_engine()
                return {"subsystem": "permissions", "ok": True, "action": "validated engine"}
            except Exception as exc:
                return {"subsystem": "permissions", "ok": False, "error": str(exc)}

        def _recover_audit() -> dict:
            try:
                from aetheros_security.audit import get_audit_logger, AuditEventType
                get_audit_logger().log(
                    AuditEventType.SECURITY_ALERT,
                    source="security.recovery",
                    message="audit recovery probe",
                )
                return {"subsystem": "audit", "ok": True, "action": "wrote probe entry"}
            except Exception as exc:
                return {"subsystem": "audit", "ok": False, "error": str(exc)}

        def _recover_authentication() -> dict:
            try:
                from aetheros_security.authentication import get_authentication_manager
                get_authentication_manager()
                return {"subsystem": "authentication", "ok": True, "action": "validated manager"}
            except Exception as exc:
                return {"subsystem": "authentication", "ok": False, "error": str(exc)}

        self._recovery_handlers = {
            "secrets": _recover_secrets,
            "encryption": _recover_encryption,
            "permissions": _recover_permissions,
            "audit": _recover_audit,
            "authentication": _recover_authentication,
            "session": _recover_authentication,
        }

    def get_security_status(self) -> dict:
        """Get overall security status."""
        return {
            "zero_trust": self._zero_trust,
            "initialized": self._initialized,
            "version": __version__,
            "policies": len(self._policies),
        }


# Global security manager
_security_manager: SecurityManager | None = None


def get_security_manager() -> SecurityManager:
    """Return the global SecurityManager singleton."""
    global _security_manager
    if _security_manager is None:
        _security_manager = SecurityManager()
    return _security_manager
