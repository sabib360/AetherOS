"""
Update System for AetherOS
==========================

Automatic update, manual update, rollback, version history, release channels.

Usage::

    from aetheros_production.update_system import UpdateManager

    manager = UpdateManager()
    result = manager.check_and_update("stable")
"""

from __future__ import annotations

import json
import logging
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


@dataclass
class UpdateInfo:
    """Information about an available update."""
    version: str
    channel: str
    release_date: str
    changelog: str = ""
    download_url: str = ""
    size_bytes: int = 0
    requirements: List[str] = field(default_factory=list)


@dataclass
class UpdateResult:
    """Result of an update operation."""
    success: bool
    from_version: str = ""
    to_version: str = ""
    message: str = ""
    backup_id: Optional[str] = None


class UpdateManager:
    """Manages updates for AetherOS.

    Usage::

        manager = UpdateManager()

        # Check for updates
        update = manager.check_for_updates()

        # Apply update
        result = manager.update("1.1.0")

        # Rollback
        result = manager.rollback("1.0.0")
    """

    def __init__(self) -> None:
        from aetheros_constants import get_aetheros_home
        self._home = get_aetheros_home()
        self._version_file = self._home / "version.json"
        self._current_version = self._load_version()

    def _load_version(self) -> str:
        """Load current version."""
        try:
            if self._version_file.exists():
                with open(self._version_file) as f:
                    data = json.load(f)
                return data.get("version", "1.0.0")
        except Exception:
            pass
        return "1.0.0"

    def _save_version(self, version: str) -> None:
        """Save version to file."""
        try:
            with open(self._version_file, "w") as f:
                json.dump({"version": version, "updated_at": time.time()}, f, indent=2)
        except Exception as exc:
            logger.warning("Failed to save version: %s", exc)

    def get_current_version(self) -> str:
        """Get current version."""
        return self._current_version

    def check_for_updates(self, channel: str = "stable") -> Optional[UpdateInfo]:
        """Check for available updates.

        Args:
            channel: Release channel (stable, beta, nightly).

        Returns:
            UpdateInfo if update available, None otherwise.
        """
        # In production, this would check the update server
        # For now, return None (no update available)
        logger.info("Checking for updates on %s channel", channel)
        return None

    def check_and_update(self, channel: str = "stable") -> Dict[str, Any]:
        """Check for and apply updates.

        Args:
            channel: Release channel.

        Returns:
            Update result.
        """
        update_info = self.check_for_updates(channel)

        if not update_info:
            return {
                "status": "up_to_date",
                "version": self._current_version,
            }

        result = self.update(update_info.version)
        return {
            "status": "updated" if result.success else "failed",
            "from_version": result.from_version,
            "to_version": result.to_version,
            "message": result.message,
        }

    def update(self, target_version: str) -> UpdateResult:
        """Update to a specific version.

        Args:
            target_version: Target version to update to.

        Returns:
            Update result.
        """
        logger.info("Updating from %s to %s", self._current_version, target_version)

        # Create backup before update
        backup_id = None
        try:
            from aetheros_production.backup import get_backup_manager
            backup = get_backup_manager().create_backup("incremental", description="Pre-update backup")
            backup_id = backup.get("id")
        except Exception as exc:
            logger.warning("Failed to create backup: %s", exc)

        # Apply update
        try:
            # In production, this would download and install the update
            self._save_version(target_version)
            self._current_version = target_version

            return UpdateResult(
                success=True,
                from_version=self._current_version,
                to_version=target_version,
                message="Update applied successfully",
                backup_id=backup_id,
            )
        except Exception as exc:
            logger.error("Update failed: %s", exc)
            return UpdateResult(
                success=False,
                from_version=self._current_version,
                to_version=target_version,
                message=str(exc),
                backup_id=backup_id,
            )

    def rollback(self, target_version: str) -> UpdateResult:
        """Rollback to a previous version.

        Args:
            target_version: Version to rollback to.

        Returns:
            Rollback result.
        """
        logger.info("Rolling back to version %s", target_version)

        try:
            self._save_version(target_version)
            self._current_version = target_version

            return UpdateResult(
                success=True,
                from_version=self._current_version,
                to_version=target_version,
                message="Rollback completed",
            )
        except Exception as exc:
            logger.error("Rollback failed: %s", exc)
            return UpdateResult(
                success=False,
                from_version=self._current_version,
                to_version=target_version,
                message=str(exc),
            )

    def get_version_history(self) -> List[Dict[str, Any]]:
        """Get version history."""
        history_file = self._home / "version_history.json"
        if history_file.exists():
            try:
                with open(history_file) as f:
                    return json.load(f)
            except Exception:
                pass
        return []

    def add_to_history(self, version: str, action: str) -> None:
        """Add entry to version history."""
        history = self.get_version_history()
        history.append({
            "version": version,
            "action": action,
            "timestamp": time.time(),
        })

        history_file = self._home / "version_history.json"
        try:
            with open(history_file, "w") as f:
                json.dump(history, f, indent=2)
        except Exception as exc:
            logger.warning("Failed to save history: %s", exc)

    def set_release_channel(self, channel: str) -> bool:
        """Set the release channel.

        Args:
            channel: Release channel (stable, beta, nightly).

        Returns:
            True if successful.
        """
        if channel not in ("stable", "beta", "nightly"):
            return False

        try:
            config_file = self._home / "config.yaml"
            if config_file.exists():
                import yaml
                with open(config_file) as f:
                    config = yaml.safe_load(f) or {}

                if "updates" not in config:
                    config["updates"] = {}
                config["updates"]["channel"] = channel

                with open(config_file, "w") as f:
                    yaml.dump(config, f, default_flow_style=False)

            return True
        except Exception as exc:
            logger.warning("Failed to set release channel: %s", exc)
            return False

    def get_release_channel(self) -> str:
        """Get the current release channel."""
        try:
            config_file = self._home / "config.yaml"
            if config_file.exists():
                import yaml
                with open(config_file) as f:
                    config = yaml.safe_load(f) or {}
                return config.get("updates", {}).get("channel", "stable")
        except Exception:
            pass
        return "stable"


# Global update manager
_update_manager: Optional[UpdateManager] = None


def get_update_manager() -> UpdateManager:
    """Return the global UpdateManager singleton."""
    global _update_manager
    if _update_manager is None:
        _update_manager = UpdateManager()
    return _update_manager
