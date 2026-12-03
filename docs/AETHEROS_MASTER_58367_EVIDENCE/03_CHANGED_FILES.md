# AETHEROS MASTER 58367 — Evidence 03: Changed Files

- `aetheros_capability/models.py` — `Task.get_next_pending_step` resolves
  dependencies by step ID (+ `_dependencies_met` helper with int-index
  fallback and unknown-ID blocking).
- `aetheros_assistant/__init__.py` — `Task.get_next_ready_step`, identical
  logic (+ `_dependencies_met` helper).
- `tests/capability/__init__.py` — new test package (matches
  `tests/cluster/` convention).
- `tests/capability/test_task_step_scheduling.py` — 19 regression tests
  (new; no existing test file covers these schedulers).

Deliberately untouched: planner, execution engine, permission model,
command gateway, orchestrator, delegation, memory, renderer/Electron,
packaging, config, dependencies.
