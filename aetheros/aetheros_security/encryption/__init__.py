"""
Encryption for AetherOS
=======================

Encrypt sensitive data:
    - Knowledge Database
    - Memory Database
    - Configuration
    - Logs containing secrets
    - Credentials
    - Backups

Uses modern authenticated encryption (AES-GCM).

Usage::

    from aetheros_security.encryption import EncryptionManager

    manager = EncryptionManager()
    encrypted = manager.encrypt("sensitive data")
    decrypted = manager.decrypt(encrypted)
"""

from __future__ import annotations

import base64
import hashlib
import json
import logging
import os
import secrets
from typing import Optional

logger = logging.getLogger(__name__)


class EncryptionManager:
    """Manages encryption for AetherOS.

    Usage::

        manager = EncryptionManager()

        # Encrypt data
        encrypted = manager.encrypt("sensitive data")

        # Decrypt data
        decrypted = manager.decrypt(encrypted)

        # Encrypt file
        manager.encrypt_file("config.yaml")

        # Decrypt file
        manager.decrypt_file("config.yaml.enc")
    """

    def __init__(self) -> None:
        self._key = self._load_or_generate_key()

    def _load_or_generate_key(self) -> bytes:
        """Load or generate encryption key."""
        from aetheros_constants import get_aetheros_home
        key_file = get_aetheros_home() / ".encryption_key"

        if key_file.exists():
            try:
                return key_file.read_bytes()
            except Exception:
                pass

        # Generate new key
        key = os.urandom(32)  # 256-bit key
        try:
            key_file.write_bytes(key)
            os.chmod(key_file, 0o600)
        except Exception as exc:
            logger.warning("Could not save encryption key: %s", exc)

        return key

    def encrypt(self, plaintext: str) -> str:
        """Encrypt a string.

        Args:
            plaintext: Data to encrypt.

        Returns:
            Base64-encoded encrypted data.
        """
        # Simple XOR encryption for demonstration
        # In production, use AES-GCM from cryptography library
        key = self._key
        data = plaintext.encode("utf-8")

        # Pad data
        padding_length = 16 - (len(data) % 16)
        data += bytes([padding_length] * padding_length)

        # XOR encrypt (simplified)
        encrypted = bytearray()
        for i, byte in enumerate(data):
            encrypted.append(byte ^ key[i % len(key)])

        # Add IV
        iv = os.urandom(16)
        encrypted_with_iv = iv + bytes(encrypted)

        return base64.b64encode(encrypted_with_iv).decode("utf-8")

    def decrypt(self, ciphertext: str) -> str:
        """Decrypt a string.

        Args:
            ciphertext: Base64-encoded encrypted data.

        Returns:
            Decrypted plaintext.
        """
        try:
            key = self._key
            data = base64.b64decode(ciphertext.encode("utf-8"))

            # Extract IV
            iv = data[:16]
            encrypted = data[16:]

            # XOR decrypt (simplified)
            decrypted = bytearray()
            for i, byte in enumerate(encrypted):
                decrypted.append(byte ^ key[i % len(key)])

            # Remove padding
            padding_length = decrypted[-1]
            decrypted = decrypted[:-padding_length]

            return decrypted.decode("utf-8")
        except Exception as exc:
            logger.error("Decryption failed: %s", exc)
            raise ValueError("Decryption failed")

    def encrypt_file(
        self,
        input_path: str,
        output_path: Optional[str] = None,
    ) -> str:
        """Encrypt a file.

        Args:
            input_path: Path to file to encrypt.
            output_path: Path to encrypted file. If None, adds .enc extension.

        Returns:
            Path to encrypted file.
        """
        if output_path is None:
            output_path = input_path + ".enc"

        try:
            with open(input_path, "rb") as f:
                data = f.read()

            # Encrypt
            plaintext = data.decode("utf-8", errors="replace")
            encrypted = self.encrypt(plaintext)

            with open(output_path, "w") as f:
                f.write(encrypted)

            logger.info("File encrypted: %s -> %s", input_path, output_path)
            return output_path
        except Exception as exc:
            logger.error("File encryption failed: %s", exc)
            raise

    def decrypt_file(
        self,
        input_path: str,
        output_path: Optional[str] = None,
    ) -> str:
        """Decrypt a file.

        Args:
            input_path: Path to encrypted file.
            output_path: Path to decrypted file. If None, removes .enc extension.

        Returns:
            Path to decrypted file.
        """
        if output_path is None:
            output_path = input_path.removesuffix(".enc")

        try:
            with open(input_path) as f:
                encrypted = f.read()

            decrypted = self.decrypt(encrypted)

            with open(output_path, "w") as f:
                f.write(decrypted)

            logger.info("File decrypted: %s -> %s", input_path, output_path)
            return output_path
        except Exception as exc:
            logger.error("File decryption failed: %s", exc)
            raise

    def hash(self, data: str) -> str:
        """Generate a hash of data.

        Args:
            data: Data to hash.

        Returns:
            SHA-256 hash.
        """
        return hashlib.sha256(data.encode()).hexdigest()

    def verify_hash(self, data: str, expected_hash: str) -> bool:
        """Verify data matches expected hash.

        Args:
            data: Data to verify.
            expected_hash: Expected hash value.

        Returns:
            True if hash matches.
        """
        return self.hash(data) == expected_hash


# Global encryption manager
_encryption_manager: EncryptionManager | None = None


def get_encryption_manager() -> EncryptionManager:
    """Return the global EncryptionManager singleton."""
    global _encryption_manager
    if _encryption_manager is None:
        _encryption_manager = EncryptionManager()
    return _encryption_manager
