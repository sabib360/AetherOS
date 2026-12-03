# AETHEROS MASTER 58368 — Evidence 00: Scope & Baseline

## Starting point verified

- Read: `AETHEROS_MASTER_58367_EXECUTION_REPORT.md` (status
  `AETHEROS_EXECUTION_UPGRADE_COMPLETE`), `AETHEROS_MASTER_58367_EVIDENCE/`
  (00–07), the Fix Ledger tail (58367 entry present).
- Verified in the working tree (not assumed from the report): the 58367
  ID-map schedulers are present in both `aetheros_capability/models.py:349`
  and `aetheros_assistant/__init__.py` (`get_next_ready_step`); all three
  58368 leads were re-confirmed against current source before editing.
- Prior closures preserved untouched: 58361 F-1–F-5, 58362 G-1–G-7,
  58363 H-1, 58366 H-2, 58367 I-1. No renderer/Electron file modified.

## Scope (leads investigated → disposition)

| Lead | Finding | Disposition |
|---|---|---|
| Empty/leftover plans report `COMPLETED` | CONFIRMED in both runtimes (assistant Phase 8 blanket rule; gateway Phase 6 unconditional `COMPLETED`) | Fixed with explicit completion contract |
| `submit_*` lose task IDs | CONFIRMED for the 4 assistant legacy wrappers (returned `""` always); gateway `submit_*` investigated and CLEARED (`Task(id=request.id)` → `TaskHandle.task_id`, retrievable) | Fixed assistant side only |
| Phase-7 guard unreachable/ineffective | CONFIRMED: assistant `if task.state == EXECUTING` dead on success path (`_execute_plan` leaves `VERIFYING`) + `_verify_results` was `pass`; gateway `_verify_results` step gate vacuous (`dict.get("passed")` on dict-of-dicts) | Fixed via single terminal decision point per runtime |

## Test baseline

- `tests/capability/test_task_step_scheduling.py` (58367): 19 tests.
- Adjacent suites: capability registry, automation orchestrator/lifecycle/
  runtime-fixes. No Python tests previously covered completion/identity.
