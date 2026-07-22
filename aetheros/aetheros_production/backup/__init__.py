"""
Backup System for AetherOS
==========================

Automatic backup, incremental backup, snapshot, export, restore, disaster recovery.

Usage::

    from aetheros_production.backup import BackupManager

    manager = BackupManager()
    backup = manager.create_backup("full")
    manager.restore_backup(backup["id"])
"""

from __future__ import annotations

import json
import logging
import shutil
import time
import zipfile
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


@dataclass
class BackupInfo:
    """Information about a backup."""
    backup_id: str
    timestamp: float
    backup_type: str
    size_bytes: int = 0
    path: str = ""
    description: str = ""
    includes: List[str] = field(default_factory=list)


class BackupManager:
    """Manages backups for AetherOS.

    Usage::

        manager = BackupManager()

        # Create backup
        backup = manager.create_backup("full")

        # List backups
        backups = manager.list_backups()

        # Restore backup
        manager.restore_backup(backup["id"])
    """

    def __init__(self) -> None:
        from aetheros_constants import get_aetheros_home
        self._home = get_aetheros_home()
        self._backup_dir = self._home / "backups"
        self._backup_dir.mkdir(parents=True, exist_ok=True)

    def create_backup(
        self,
        backup_type: str = "full",
        description: str = "",
    ) -> Dict[str, Any]:
        """Create a backup.

        Args:
            backup_type: Type of backup (full, incremental, snapshot).
            description: Optional description.

        Returns:
            Backup information.
        """
        import uuid

        backup_id = str(uuid.uuid4())[:8]
        timestamp = time.time()

        logger.info("Creating %s backup: %s", backup_type, backup_id)

        # Determine what to backup
        includes = self._get_backup_includes(backup_type)

        # Create backup archive
        backup_path = self._backup_dir / f"backup_{backup_id}.zip"

        try:
            with zipfile.ZipFile(backup_path, "w", zipfile.ZIP_DEFLATED) as zf:
                for include_path in includes:
                    full_path = self._home / include_path
                    if full_path.exists():
                        if full_path.is_file():
                            zf.write(full_path, include_path)
                        elif full_path.is_dir():
                            for file in full_path.rglob("*"):
                                if file.is_file():
                                    arcname = str(file.relative_to(self._home))
                                    zf.write(file, arcname)

            size_bytes = backup_path.stat().st_size

            # Save backup metadata
            metadata = BackupInfo(
                backup_id=backup_id,
                timestamp=timestamp,
                backup_type=backup_type,
                size_bytes=size_bytes,
                path=str(backup_path),
                description=description,
                includes=includes,
            )

            metadata_path = self._backup_dir / f"backup_{backup_id}.json"
            with open(metadata_path, "w") as f:
                json.dump({
                    "backup_id": metadata.backup_id,
                    "timestamp": metadata.timestamp,
                    "backup_type": metadata.backup_type,
                    "size_bytes": metadata.size_bytes,
                    "path": metadata.path,
                    "description": metadata.description,
                    "includes": metadata.includes,
                }, f, indent=2)

            logger.info("Backup created: %s (%d bytes)", backup_id, size_bytes)

            return {
                "id": backup_id,
                "type": backup_type,
                "size_bytes": size_bytes,
                "path": str(backup_path),
            }

        except Exception as exc:
            logger.error("Backup failed: %s", exc)
            return {"error": str(exc)}

    def _get_backup_includes(self, backup_type: str) -> List[str]:
        """Get list of paths to include in backup."""
        if backup_type == "full":
            return [
                "config.yaml",
                ".env",
                "plugins/",
                "skills/",
                "memory/",
                "sessions/",
            ]
        elif backup_type == "incremental":
            return [
                "config.yaml",
                "sessions/",
            ]
        elif backup_type == "snapshot":
            return [
                "config.yaml",
            ]
        return []

    def list_backups(self) -> List[Dict[str, Any]]:
        """List all backups."""
        backups = []
        for metadata_file in sorted(self._backup_dir.glob("backup_*.json"), reverse=True):
            try:
                with open(metadata_file) as f:
                    backups.append(json.load(f))
            except Exception:
                pass
        return backups

    def get_backup(self, backup_id: str) -> Optional[Dict[str, Any]]:
        """Get backup information."""
        metadata_path = self._backup_dir / f"backup_{backup_id}.json"
        if metadata_path.exists():
            with open(metadata_path) as f:
                return json.load(f)
        return None

    def restore_backup(self, backup_id: str) -> Dict[str, Any]:
        """Restore from a backup.

        Args:
            backup_id: ID of the backup to restore.

        Returns:
            Restore result.
        """
        backup_info = self.get_backup(backup_id)
        if not backup_info:
            return {"error": f"Backup {backup_id} not found"}

        backup_path = Path(backup_info["path"])
        if not backup_path.exists():
            return {"error": "Backup file not found"}

        logger.info("Restoring backup: %s", backup_id)

        try:
            with zipfile.ZipFile(backup_path, "r") as zf:
                zf.extractall(self._home)

            logger.info("Backup restored: %s", backup_id)
            return {"success": True, "backup_id": backup_id}

        except Exception as exc:
            logger.error("Restore failed: %s", exc)
            return {"error": str(exc)}

    def delete_backup(self, backup_id: str) -> bool:
        """Delete a backup."""
        backup_path = self._backup_dir / f"backup_{backup_id}.zip"
        metadata_path = self._backup_dir / f"backup_{backup_id}.json"

        deleted = False
        if backup_path.exists():
            backup_path.unlink()
            deleted = True
        if metadata_path.exists():
            metadata_path.unlink()
            deleted = True

        return deleted

    def export_backup(self, backup_id: str, export_path: str) -> bool:
        """Export a backup to a file."""
        backup_path = self._backup_dir / f"backup_{backup_id}.zip"
        if not backup_path.exists():
            return False

        try:
            shutil.copy2(backup_path, export_path)
            return True
        except Exception:
            return False

    def import_backup(self, import_path: str) -> Optional[str]:
        """Import a backup from a file."""
        import uuid

        if not Path(import_path).exists():
            return None

        backup_id = str(uuid.uuid4())[:8]
        dest_path = self._backup_dir / f"backup_{backup_id}.zip"

        try:
            shutil.copy2(import_path, dest_path)

            # Create metadata
            metadata = {
                "backup_id": backup_id,
                "timestamp": time.time(),
                "backup_type": "imported",
                "size_bytes": dest_path.stat().st_size,
                "path": str(dest_path),
                "description": "Imported backup",
                "includes": [],
            }

            metadata_path = self._backup_dir / f"backup_{backup_id}.json"
            with open(metadata_path, "w") as f:
                json.dump(metadata, f, indent=2)

            return backup_id
        except Exception:
            return None


# Global backup manager
_backup_manager: Optional[BackupManager] = None


def get_backup_manager() -> BackupManager:
    """Return the global BackupManager singleton."""
    global _backup_manager
    if _backup_manager is None:
        _backup_manager = BackupManager()
    return _backup_manager
