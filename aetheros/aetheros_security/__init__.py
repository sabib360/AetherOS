"""
AetherOS Security OS
====================

Zero Trust Security Framework for AetherOS.

Architecture::

    aetheros_security/
        __init__.py          Package exports and version
        permissions/         Granular permission engine
        sandbox/             Secure sandbox execution
        secrets/             Secrets management
        encryption/          Encryption services
        ai_security/         AI-specific security
        audit/               Audit logging
        threat/              Threat detection
        rate_limit/          Rate limiting
        authentication/      Authentication
        session/             Session management
        supply_chain/        Supply chain security
        dlp/                 Data loss prevention
        network/             Network security
        cli/                 Security CLI commands
        web_ui/              Security dashboard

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

# Security version
__version__: Final[str] = "1.0.0"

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
    """

    def __init__(self) -> None:
        self._initialized = False
        self._zero_trust = ZERO_TRUST_ENABLED

    def initialize(self) -> None:
        """Initialize the security system."""
        if self._initialized:
            return

        logger.info("Initializing AetherOS Security OS v%s", __version__)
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

    def get_audit_log(self, limit: int = 100) -> list:
        """Get recent audit log entries."""
        from aetheros_security.audit import get_audit_logger
        logger = get_audit_logger()
        return logger.get_recent(limit)

    def get_security_status(self) -> dict:
        """Get overall security status."""
        return {
            "zero_trust": self._zero_trust,
            "initialized": self._initialized,
            "version": __version__,
        }


# Global security manager
_security_manager: SecurityManager | None = None


def get_security_manager() -> SecurityManager:
    """Return the global SecurityManager singleton."""
    global _security_manager
    if _security_manager is None:
        _security_manager = SecurityManager()
    return _security_manager
