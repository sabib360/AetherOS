# AETHEROS MASTER 58367 — Evidence 04: Verification Commands & Results

All runs use the repo venv (`D:\hermes-agent-main\aetheros\.venv`,
Python 3.12.13), hermetic (no credentials set, no network).

| Command | Result |
|---|---|
| `pytest tests/capability/test_task_step_scheduling.py -q` | **19 passed, exit 0** |
| `pytest tests/capability/ tests/cluster/test_capability_registry.py tests/aetheros_automation/test_orchestrator.py tests/aetheros_automation/test_lifecycle.py tests/aetheros_automation/test_runtime_fixes.py -q` | **119 passed, exit 0** |
| `py_compile` on both edited source files + new test | exit 0 |
| `ruff check` on edited sources + new test | 2 errors, both **pre-existing** (`aetheros_assistant/__init__.py:1019,1032` `open()` without `encoding` in `_load_checkpoints`, untouched lines); **0 errors in changed regions or new test** |
| `mypy` | not installed in venv; not run (no new typed public API) |

## What the tests prove

- Linear chains schedule strictly in dependency order (both schedulers).
- A step is blocked while its dependency is running, ready once completed.
- Diamonds wait for all dependencies; independent steps are not starved by
  a stuck sibling; empty plans yield no step.
- Unknown dependency IDs block scheduling without raising (no out-of-order
  execution, no crash) — the exact pre-fix `TypeError` is pinned by
  `test_string_id_deps_do_not_raise`.
- Legacy integer entries still resolve positionally.
- Both canonical schedulers agree on identical plans.

## What the tests do not prove

- Live model/provider/tool execution (no creds; `TOOL_EXECUTION_AVAILABLE`
  path unexercised — mocks prove behavior against the mock contract only).
- End-to-end gateway turns, voice, or packaged-app behavior (unchanged
  external blockers).
- Full Python suite re-run (change is scheduler-local; adjacent suites run).
- Desktop renderer (untouched; 58366 baseline 137/908 vitest frozen).
