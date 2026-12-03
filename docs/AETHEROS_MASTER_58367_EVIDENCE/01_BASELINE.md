# AETHEROS MASTER 58367 — Evidence 01: Baseline & Reproduction

## Baseline

- Prior reports read: 58363 acceptance (137 vitest / 904 pass, H-1 closed),
  58364 closure (evidence-only, no source changes), 58366 roadmap
  (H-2 fixed, 137/908 vitest; remaining P0/P1 all `BLOCKED_EXTERNAL`).
  58365 report absent (confirmed missing, proceeded from 58363/58364/58366).
- Permanently closed fixes preserved: 58361 F-1–F-5, 58362 G-1–G-7,
  58363 H-1, 58366 H-2. None touched (renderer files unmodified).
- No existing Python tests covered `aetheros_capability` scheduling or
  `aetheros_assistant` task methods (grep over `tests/` → zero matches).

## Reproduction (pre-fix, venv Python 3.12.13)

```python
from aetheros_capability.models import Task, TaskStep, TaskState
t = Task(goal='test')
t.plan = [TaskStep(id='s1', name='a', state=TaskState.COMPLETED),
          TaskStep(id='s2', name='b', dependencies=['s1'])]
t.get_next_pending_step()
# TypeError: '<' not supported between instances of 'str' and 'int'
```

Identical crash via `aetheros_assistant.Task.get_next_ready_step`.
First-step scheduling did not crash (dependency-free step returns before
the bad comparison runs), which is why single-step plans masked the defect.

## Contract violated

- `aetheros_capability/models.py:257` — `dependencies: List[str]` "step IDs
  that must complete first".
- `aetheros_capability/planner.py:62,386` — `dependencies: List[str]`,
  prompt asks for "list of step IDs this depends on".
- Every other consumer treats deps as IDs (`orchestrator.py:290-301`
  `all(d in completed ...)`, `nlp_automation.py:108` appends
  `tasks[i-1].id`, `tasks/graph.py` ID-keyed adjacency).
- Only the two `Task.get_next_*` schedulers consumed them as integer
  indices (`self.plan[dep_idx] ... if dep_idx < len(self.plan)`).
