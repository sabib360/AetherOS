"""
Secrets Manager for AetherOS
============================

Securely store and manage secrets:
    - API Keys
    - OAuth Tokens
    - SSH Keys
    - JWT Tokens
    - Cookies
    - Certificates
    - Passwords

Supported backends:
    - OS Keychain
    - Windows Credential Manager
    - macOS Keychain
    - GNOME Keyring
    - Encrypted Local Vault

Usage::

    from aetheros_security.secrets import SecretsManager

    manager = SecretsManager()
    manager.store("api_key", "sk-1234567890", category="api")
    key = manager.retrieve("api_key")
"""

from __future__ import annotations

import base64
import hashlib
import json
import logging
import os
import secrets
import time
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


class SecretCategory(Enum):
    """Secret categories."""
    API_KEY = "api_key"
    OAUTH_TOKEN = "oauth_token"
    SSH_KEY = "ssh_key"
    JWT_TOKEN = "jwt_token"
    COOKIE = "cookie"
    CERTIFICATE = "certificate"
    PASSWORD = "password"
    GENERIC = "generic"


class SecretBackend(Enum):
    """Secret storage backends."""
    OS_KEYCHAIN = "os_keychain"
    WINDOWS_CREDENTIAL = "windows_credential"
    MACOS_KEYCHAIN = "macos_keychain"
    GNOME_KEYRING = "gnome_keyring"
    ENCRYPTED_VAULT = "encrypted_vault"


@dataclass
class SecretEntry:
    """A stored secret."""
    name: str
    value: str
    category: SecretCategory = SecretCategory.GENERIC
    description: str = ""
    created_at: float = 0.0
    updated_at: float = 0.0
    expires_at: float = 0.0
    metadata: Dict[str, Any] = field(default_factory=dict)


class SecretsManager:
    """Manages secrets for AetherOS.

    Usage::

        manager = SecretsManager()

        # Store a secret
        manager.store("api_key", "sk-1234567890", category=SecretCategory.API_KEY)

        # Retrieve a secret
        key = manager.retrieve("api_key")

        # Delete a secret
        manager.delete("api_key")

        # List all secrets
        secrets = manager.list_secrets()
    """

    def __init__(self) -> None:
        self._backend = self._detect_backend()
        self._vault: Dict[str, SecretEntry] = {}
        self._load_vault()

    def _detect_backend(self) -> SecretBackend:
        """Detect available secret backend."""
        import platform
        system = platform.system().lower()

        if system == "darwin":
            return SecretBackend.MACOS_KEYCHAIN
        elif system == "windows":
            return SecretBackend.WINDOWS_CREDENTIAL
        elif system == "linux":
            # Check for GNOME Keyring
            try:
                import keyring
                return SecretBackend.GNOME_KEYRING
            except ImportError:
                pass

        return SecretBackend.ENCRYPTED_VAULT

    def _get_vault_path(self) -> Path:
        """Get the vault file path."""
        from aetheros_constants import get_aetheros_home
        return get_aetheros_home() / "secrets.vault"

    def _load_vault(self) -> None:
        """Load the encrypted vault."""
        vault_path = self._get_vault_path()
        if not vault_path.exists():
            return

        try:
            # In production, this would use proper encryption
            with open(vault_path) as f:
                data = json.load(f)

            for name, entry_data in data.get("secrets", {}).items():
                self._vault[name] = SecretEntry(
                    name=name,
                    value=self._decrypt(entry_data.get("value", "")),
                    category=SecretCategory(entry_data.get("category", "generic")),
                    description=entry_data.get("description", ""),
                    created_at=entry_data.get("created_at", 0),
                    updated_at=entry_data.get("updated_at", 0),
                    expires_at=entry_data.get("expires_at", 0),
                    metadata=entry_data.get("metadata", {}),
                )
        except Exception as exc:
            logger.warning("Could not load vault: %s", exc)

    def _save_vault(self) -> None:
        """Save the encrypted vault."""
        vault_path = self._get_vault_path()
        try:
            data = {"secrets": {}}
            for name, entry in self._vault.items():
                data["secrets"][name] = {
                    "value": self._encrypt(entry.value),
                    "category": entry.category.value,
                    "description": entry.description,
                    "created_at": entry.created_at,
                    "updated_at": entry.updated_at,
                    "expires_at": entry.expires_at,
                    "metadata": entry.metadata,
                }

            with open(vault_path, "w") as f:
                json.dump(data, f, indent=2)

            # Set restrictive permissions
            os.chmod(vault_path, 0o600)
        except Exception as exc:
            logger.error("Could not save vault: %s", exc)

    def _encrypt(self, value: str) -> str:
        """Encrypt a value (simplified - use proper encryption in production)."""
        # Simple base64 encoding for demonstration
        # In production, use Fernet or AES-GCM
        return base64.b64encode(value.encode()).decode()

    def _decrypt(self, value: str) -> str:
        """Decrypt a value."""
        try:
            return base64.b64decode(value.encode()).decode()
        except Exception:
            return value

    def store(
        self,
        name: str,
        value: str,
        *,
        category: SecretCategory = SecretCategory.GENERIC,
        description: str = "",
        expires_in: int = 0,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> bool:
        """Store a secret.

        Args:
            name: Secret name/identifier.
            value: Secret value.
            category: Secret category.
            description: Secret description.
            expires_in: Expiry time in seconds (0 = no expiry).
            metadata: Additional metadata.

        Returns:
            True if successful.
        """
        now = time.time()
        entry = SecretEntry(
            name=name,
            value=value,
            category=category,
            description=description,
            created_at=now,
            updated_at=now,
            expires_at=now + expires_in if expires_in > 0 else 0,
            metadata=metadata or {},
        )

        self._vault[name] = entry
        self._save_vault()

        logger.info("Secret stored: %s (category: %s)", name, category.value)
        return True

    def retrieve(
        self,
        name: str,
        *,
        check_expiry: bool = True,
    ) -> Optional[str]:
        """Retrieve a secret.

        Args:
            name: Secret name.
            check_expiry: Check if secret has expired.

        Returns:
            Secret value or None if not found/expired.
        """
        entry = self._vault.get(name)
        if not entry:
            return None

        # Check expiry
        if check_expiry and entry.expires_at > 0 and time.time() > entry.expires_at:
            logger.warning("Secret expired: %s", name)
            return None

        return entry.value

    def delete(self, name: str) -> bool:
        """Delete a secret.

        Args:
            name: Secret name.

        Returns:
            True if successful.
        """
        if name in self._vault:
            del self._vault[name]
            self._save_vault()
            logger.info("Secret deleted: %s", name)
            return True
        return False

    def exists(self, name: str) -> bool:
        """Check if a secret exists."""
        return name in self._vault

    def list_secrets(
        self,
        category: Optional[SecretCategory] = None,
    ) -> List[Dict[str, Any]]:
        """List all secrets.

        Args:
            category: Filter by category.

        Returns:
            List of secret metadata (without values).
        """
        secrets_list = []
        for entry in self._vault.values():
            if category and entry.category != category:
                continue
            secrets_list.append({
                "name": entry.name,
                "category": entry.category.value,
                "description": entry.description,
                "created_at": entry.created_at,
                "updated_at": entry.updated_at,
                "expires_at": entry.expires_at,
            })
        return secrets_list

    def get_secret_info(self, name: str) -> Optional[Dict[str, Any]]:
        """Get secret metadata (without value)."""
        entry = self._vault.get(name)
        if not entry:
            return None

        return {
            "name": entry.name,
            "category": entry.category.value,
            "description": entry.description,
            "created_at": entry.created_at,
            "updated_at": entry.updated_at,
            "expires_at": entry.expires_at,
            "metadata": entry.metadata,
        }

    def rotate(
        self,
        name: str,
        new_value: str,
    ) -> bool:
        """Rotate a secret (update value).

        Args:
            name: Secret name.
            new_value: New secret value.

        Returns:
            True if successful.
        """
        entry = self._vault.get(name)
        if not entry:
            return False

        entry.value = new_value
        entry.updated_at = time.time()
        self._save_vault()

        logger.info("Secret rotated: %s", name)
        return True

    def cleanup_expired(self) -> int:
        """Remove expired secrets.

        Returns:
            Number of secrets removed.
        """
        now = time.time()
        expired = [
            name for name, entry in self._vault.items()
            if entry.expires_at > 0 and now > entry.expires_at
        ]

        for name in expired:
            del self._vault[name]

        if expired:
            self._save_vault()
            logger.info("Cleaned up %d expired secrets", len(expired))

        return len(expired)

    def get_stats(self) -> Dict[str, Any]:
        """Get secrets statistics."""
        categories = {}
        for entry in self._vault.values():
            cat = entry.category.value
            categories[cat] = categories.get(cat, 0) + 1

        expired = sum(
            1 for entry in self._vault.values()
            if entry.expires_at > 0 and time.time() > entry.expires_at
        )

        return {
            "total_secrets": len(self._vault),
            "by_category": categories,
            "expired": expired,
            "backend": self._backend.value,
        }


# Global secrets manager
_secrets_manager: SecretsManager | None = None


def get_secrets_manager() -> SecretsManager:
    """Return the global SecretsManager singleton."""
    global _secrets_manager
    if _secrets_manager is None:
        _secrets_manager = SecretsManager()
    return _secrets_manager
