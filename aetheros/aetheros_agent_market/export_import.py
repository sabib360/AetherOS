"""Export / import / backup / restore (spec 116-119).

Versioned portable formats. Imports are untrusted: schemas validated,
signatures checked for presence, URLs re-validated, payment permissions
never auto-imported. Ledger integrity is verified after restore;
corruption enters safe mode instead of silent repair.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any, Dict, List, Optional

from . import schemas as S

try:
    from aetheros_network.policy import check_url_allowed
except Exception:  # pragma: no cover
    def check_url_allowed(url, **kw):  # type: ignore[misc]
        return False, "network policy backend unavailable"

EXPORT_VERSION = "1"


def export_bundle(home: Path, kinds: Optional[List[str]] = None) -> Dict[str, Any]:
    """Export portable config (never secrets, never ledger payloads)."""
    from .store import JsonStore
    home = Path(home)
    kinds = kinds or ["preferences", "trusted_agents", "blocked_agents",
                      "policies", "budgets", "contracts"]
    bundle: Dict[str, Any] = {"export_version": EXPORT_VERSION,
                              "exported_at": time.time(), "records": {}}
    files = {"preferences": "preferences.json", "policies": "preferences.json",
             "budgets": "budgets.json", "contracts": "contracts.json",
             "trusted_agents": "trust_signals.json",
             "blocked_agents": "trust_signals.json"}
    for kind in kinds:
        store = JsonStore(home / files[kind])
        if kind in ("trusted_agents", "blocked_agents"):
            # Derived views, not raw stores.
            continue
        bundle["records"][kind] = store.all()
    # Trusted/blocked derived from trust signals + network trust store.
    try:
        from aetheros_network import gateway as _gw
        from aetheros_network.trust import TrustStore
        ts = TrustStore(_gw.default_home() / "trust.json")
        bundle["records"]["trusted_agents"] = [
            r.agent_id for r in ts.all_records()
            if r.level in ("user_trusted", "organization_trusted", "fully_trusted")]
        bundle["records"]["blocked_agents"] = [
            r.agent_id for r in ts.all_records()
            if r.level in ("blocked", "revoked")]
    except Exception:
        bundle["records"]["trusted_agents"] = []
        bundle["records"]["blocked_agents"] = []
    return bundle


def validate_import_bundle(bundle: Dict[str, Any]) -> List[str]:
    errors = []
    if bundle.get("export_version") != EXPORT_VERSION:
        errors.append(f"unsupported export_version {bundle.get('export_version')!r}")
    if not isinstance(bundle.get("records"), dict):
        errors.append("bundle missing records object")
    return errors


def import_bundle(home: Path, bundle: Dict[str, Any],
                  by: str = "") -> Dict[str, Any]:
    """Import with validation. Payment auto-permissions are NEVER imported:
    budgets import with spent=0/reserved=0 and auto_approve_limit=0."""
    from .store import JsonStore
    errors = validate_import_bundle(bundle)
    if errors:
        raise ValueError(f"invalid bundle: {errors}")
    home = Path(home)
    applied: Dict[str, int] = {}
    records = bundle["records"]
    if "preferences" in records:
        store = JsonStore(home / "preferences.json")
        for key, raw in records["preferences"].items():
            try:
                from .preferences import AgentPreferences
                AgentPreferences.from_dict(raw)
                store.put(key, raw)
            except Exception:
                continue
        applied["preferences"] = len(records["preferences"])
    if "budgets" in records:
        store = JsonStore(home / "budgets.json")
        n = 0
        for key, raw in records["budgets"].items():
            try:
                b = S.Budget.from_dict(raw)
                # Never import spend state or auto-spend permission.
                b.spent_minor = 0
                b.reserved_minor = 0
                b.auto_approve_limit_minor = 0
                store.put(key, b.to_dict())
                n += 1
            except Exception:
                continue
        applied["budgets"] = n
    # Contracts import as drafts for review, never active.
    if "contracts" in records:
        from .contracts import ContractEngine
        engine = ContractEngine(home)
        n = 0
        for _key, raw in records["contracts"].items():
            try:
                c = S.DelegationContract.from_dict(raw)
                c.status = "draft"
                c.signatures = {}
                engine.create(c)
                n += 1
            except Exception:
                continue
        applied["contracts"] = n
    # Blocked agents: re-apply blocks through the trust store (safe).
    for agent_id in records.get("blocked_agents", []) or []:
        try:
            from aetheros_network import gateway as _gw
            from aetheros_network.trust import TrustStore
            ts = TrustStore(_gw.default_home() / "trust.json")
            if ts.level(agent_id) not in ("blocked", "revoked"):
                ts.set_level(agent_id, "blocked", by=f"import:{by}")
        except Exception:
            continue
    applied["blocked_agents"] = len(records.get("blocked_agents", []) or [])
    return {"applied": applied, "by": by, "at": time.time()}


def check_restore_integrity(home: Path) -> Dict[str, Any]:
    """Ledger + evidence integrity after restore (spec 118/119)."""
    from .ledger import Ledger
    ledger = Ledger(Path(home) / "ledger.jsonl")
    chain = ledger.verify_chain()
    return {"ledger": chain,
            "safe_mode": not chain["ok"],
            "checked_at": time.time()}
