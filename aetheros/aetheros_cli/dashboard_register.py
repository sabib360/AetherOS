"""``hermes dashboard register`` — stub (removed).

This command previously registered a self-hosted dashboard OAuth client with
Nous Portal. Nous Portal support has been removed from Aetheros.
"""

from __future__ import annotations

import sys


def cmd_dashboard_register(args) -> None:
    print(
        "✗ `hermes dashboard register` is not available. "
        "Nous Portal support has been removed."
    )
    sys.exit(1)
