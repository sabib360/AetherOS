"""
Packaging for AetherOS
======================

Generate packages for all platforms:
    - Windows: MSI, EXE
    - macOS: DMG, PKG
    - Linux: AppImage, Deb, RPM, Snap, Flatpak
    - Docker Images
    - Homebrew Formula
    - Winget Package
    - Chocolatey Package

Usage::

    from aetheros_production.packaging import PackagingManager

    manager = PackagingManager()
    packages = manager.generate_packages(["docker", "deb"])
"""

from __future__ import annotations

import json
import logging
import os
import platform
import shutil
import subprocess
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)


@dataclass
class PackageResult:
    """Result of package generation."""
    format: str
    path: str
    size_bytes: int
    success: bool
    error: str = ""


class PackagingManager:
    """Manages package generation for AetherOS.

    Usage::

        manager = PackagingManager()

        # Generate all packages
        results = manager.generate_packages()

        # Generate specific package
        result = manager.generate_package("docker")
    """

    def __init__(self) -> None:
        self._home = Path(__file__).parent.parent.parent
        self._output_dir = self._home / "dist"
        self._output_dir.mkdir(exist_ok=True)

    def generate_packages(
        self,
        formats: Optional[List[str]] = None,
    ) -> List[PackageResult]:
        """Generate packages for specified formats.

        Args:
            formats: List of package formats. If None, generates for current platform.

        Returns:
            List of package results.
        """
        if formats is None:
            formats = self._get_platform_formats()

        results = []
        for fmt in formats:
            result = self.generate_package(fmt)
            results.append(result)

        return results

    def _get_platform_formats(self) -> List[str]:
        """Get package formats for current platform."""
        system = platform.system().lower()
        if system == "windows":
            return ["exe", "msi"]
        elif system == "darwin":
            return ["dmg", "pkg"]
        elif system == "linux":
            return ["appimage", "deb"]
        return ["docker"]

    def generate_package(self, fmt: str) -> PackageResult:
        """Generate a package for a specific format.

        Args:
            fmt: Package format.

        Returns:
            Package result.
        """
        logger.info("Generating %s package", fmt)

        generators = {
            "docker": self._generate_docker,
            "deb": self._generate_deb,
            "rpm": self._generate_rpm,
            "appimage": self._generate_appimage,
            "snap": self._generate_snap,
            "flatpak": self._generate_flatpak,
            "homebrew": self._generate_homebrew,
            "winget": self._generate_winget,
            "chocolatey": self._generate_chocolatey,
            "msi": self._generate_msi,
            "exe": self._generate_exe,
            "dmg": self._generate_dmg,
            "pkg": self._generate_pkg,
        }

        generator = generators.get(fmt)
        if not generator:
            return PackageResult(
                format=fmt,
                path="",
                size_bytes=0,
                success=False,
                error=f"Unknown format: {fmt}",
            )

        return generator()

    def _generate_docker(self) -> PackageResult:
        """Generate Docker image."""
        dockerfile = self._home / "Dockerfile"
        if not dockerfile.exists():
            return PackageResult(
                format="docker",
                path="",
                size_bytes=0,
                success=False,
                error="Dockerfile not found",
            )

        try:
            # Build Docker image
            result = subprocess.run(
                ["docker", "build", "-t", "aetheros:latest", "."],
                cwd=str(self._home),
                capture_output=True,
                text=True,
            )

            if result.returncode == 0:
                return PackageResult(
                    format="docker",
                    path="aetheros:latest",
                    size_bytes=0,
                    success=True,
                )
            else:
                return PackageResult(
                    format="docker",
                    path="",
                    size_bytes=0,
                    success=False,
                    error=result.stderr,
                )
        except Exception as exc:
            return PackageResult(
                format="docker",
                path="",
                size_bytes=0,
                success=False,
                error=str(exc),
            )

    def _generate_deb(self) -> PackageResult:
        """Generate Debian package."""
        deb_dir = self._output_dir / "deb"
        deb_dir.mkdir(exist_ok=True)

        try:
            # Create package structure
            pkg_dir = deb_dir / "aetheros_1.0.0_amd64"
            pkg_dir.mkdir(exist_ok=True)
            (pkg_dir / "DEBIAN").mkdir(exist_ok=True)
            (pkg_dir / "usr").mkdir(exist_ok=True)
            (pkg_dir / "usr" / "bin").mkdir(parents=True, exist_ok=True)

            # Create control file
            control = """Package: aetheros
Version: 1.0.0
Architecture: amd64
Maintainer: AetherOS Team <team@aetheros.dev>
Description: AetherOS - AI Operating System
 AetherOS is a personal AI agent that runs across multiple platforms.
"""
            (pkg_dir / "DEBIAN" / "control").write_text(control)

            # Create binary
            binary_content = "#!/bin/bash\necho 'AetherOS 1.0.0'\n"
            (pkg_dir / "usr" / "bin" / "aetheros").write_text(binary_content)
            (pkg_dir / "usr" / "bin" / "aetheros").chmod(0o755)

            # Build package
            result = subprocess.run(
                ["dpkg-deb", "--build", str(pkg_dir)],
                capture_output=True,
                text=True,
            )

            deb_path = deb_dir / "aetheros_1.0.0_amd64.deb"
            if deb_path.exists():
                return PackageResult(
                    format="deb",
                    path=str(deb_path),
                    size_bytes=deb_path.stat().st_size,
                    success=True,
                )

            return PackageResult(
                format="deb",
                path="",
                size_bytes=0,
                success=False,
                error=result.stderr,
            )
        except Exception as exc:
            return PackageResult(
                format="deb",
                path="",
                size_bytes=0,
                success=False,
                error=str(exc),
            )

    def _generate_rpm(self) -> PackageResult:
        """Generate RPM package."""
        return PackageResult(
            format="rpm",
            path="",
            size_bytes=0,
            success=False,
            error="RPM generation not implemented",
        )

    def _generate_appimage(self) -> PackageResult:
        """Generate AppImage."""
        return PackageResult(
            format="appimage",
            path="",
            size_bytes=0,
            success=False,
            error="AppImage generation not implemented",
        )

    def _generate_snap(self) -> PackageResult:
        """Generate Snap package."""
        return PackageResult(
            format="snap",
            path="",
            size_bytes=0,
            success=False,
            error="Snap generation not implemented",
        )

    def _generate_flatpak(self) -> PackageResult:
        """Generate Flatpak package."""
        return PackageResult(
            format="flatpak",
            path="",
            size_bytes=0,
            success=False,
            error="Flatpak generation not implemented",
        )

    def _generate_homebrew(self) -> PackageResult:
        """Generate Homebrew formula."""
        formula = '''class Aetheros < Formula
  desc "AetherOS - AI Operating System"
  homepage "https://aetheros.dev"
  url "https://github.com/aetheros/aetheros/releases/download/v1.0.0/aetheros-1.0.0.tar.gz"
  sha256 "PLACEHOLDER"
  license "MIT"

  def install
    bin.install "aetheros"
  end

  test do
    system "#{bin}/aetheros", "--version"
  end
end
'''
        formula_path = self._output_dir / "aetheros.rb"
        formula_path.write_text(formula)

        return PackageResult(
            format="homebrew",
            path=str(formula_path),
            size_bytes=formula_path.stat().st_size,
            success=True,
        )

    def _generate_winget(self) -> PackageResult:
        """Generate Winget manifest."""
        manifest = '''PackageIdentifier: AetherOS.AetherOS
PackageVersion: 1.0.0
PackageName: AetherOS
PackageLocale: en-US
Publisher: AetherOS
ShortDescription: AI Operating System
License: MIT
Installers:
  - Architecture: x64
    InstallerType: exe
    InstallerUrl: https://github.com/aetheros/aetheros/releases/download/v1.0.0/aetheros-setup.exe
    InstallerSha256: PLACEHOLDER
'''
        manifest_path = self._output_dir / "aetheros-winget.yaml"
        manifest_path.write_text(manifest)

        return PackageResult(
            format="winget",
            path=str(manifest_path),
            size_bytes=manifest_path.stat().st_size,
            success=True,
        )

    def _generate_chocolatey(self) -> PackageResult:
        """Generate Chocolatey package."""
        nuspec = '''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://schemas.microsoft.com/packaging/2015/06/nuspec.xsd">
  <metadata>
    <id>aetheros</id>
    <version>1.0.0</version>
    <title>AetherOS</title>
    <authors>AetherOS Team</authors>
    <description>AI Operating System</description>
    <licenseUrl>https://opensource.org/licenses/MIT</licenseUrl>
    <requireLicenseAcceptance>false</requireLicenseAcceptance>
  </metadata>
  <files>
    <file src="tools\\**" target="tools" />
  </files>
</package>
'''
        nuspec_path = self._output_dir / "aetheros.nuspec"
        nuspec_path.write_text(nuspec)

        return PackageResult(
            format="chocolatey",
            path=str(nuspec_path),
            size_bytes=nuspec_path.stat().st_size,
            success=True,
        )

    def _generate_msi(self) -> PackageResult:
        """Generate Windows MSI installer."""
        return PackageResult(
            format="msi",
            path="",
            size_bytes=0,
            success=False,
            error="MSI generation requires WiX Toolset",
        )

    def _generate_exe(self) -> PackageResult:
        """Generate Windows EXE installer."""
        return PackageResult(
            format="exe",
            path="",
            size_bytes=0,
            success=False,
            error="EXE generation requires NSIS or Inno Setup",
        )

    def _generate_dmg(self) -> PackageResult:
        """Generate macOS DMG."""
        return PackageResult(
            format="dmg",
            path="",
            size_bytes=0,
            success=False,
            error="DMG generation requires macOS",
        )

    def _generate_pkg(self) -> PackageResult:
        """Generate macOS PKG."""
        return PackageResult(
            format="pkg",
            path="",
            size_bytes=0,
            success=False,
            error="PKG generation requires macOS",
        )


# Global packaging manager
_packaging_manager: Optional[PackagingManager] = None


def get_packaging_manager() -> PackagingManager:
    """Return the global PackagingManager singleton."""
    global _packaging_manager
    if _packaging_manager is None:
        _packaging_manager = PackagingManager()
    return _packaging_manager
