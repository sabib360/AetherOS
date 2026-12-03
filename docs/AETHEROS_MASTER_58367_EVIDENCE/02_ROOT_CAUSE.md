# AETHEROS MASTER 58367 — Evidence 02: Root-Cause Analysis

## Root cause

`Task.get_next_pending_step` (`aetheros_capability/models.py:349`) and
`Task.get_next_ready_step` (`aetheros_assistant/__init__.py:272`) were
written against an index-based dependency model that no producer uses:

```python
deps_met = all(
    self.plan[dep_idx].state == TaskState.COMPLETED
    for dep_idx in step.dependencies
    if dep_idx < len(self.plan)
)
```

With documented string-ID dependencies, `dep_idx < len(self.plan)` raises
`TypeError` in Python 3 the first time a step with dependencies is
evaluated after its dependencies complete. The exception propagates out of
`CommandGateway._execute_plan` / `PersonalAssistantRuntime._execute_plan`
into the task-loop `except`, marking the task FAILED with
`'<' not supported between instances of 'str' and 'int'` — a confusing
false failure for a correctly-formed plan.

## Why single-step plans hid it

The planner's simple path emits one dependency-free step, which returns
before the comparison executes. Only the LLM multi-step path
(`planner.py:409-419`, IDs from the model) or hand-built plans trigger it —
exactly the "complex request" path this mission prioritizes.

## Fix

Resolve dependencies by step ID via an ID→step map; unknown IDs count as
unmet (step waits, never runs out of order, never crashes); plain `int`
entries keep legacy positional meaning. Identical logic in both schedulers
(the assistant `Task` is a separate superset type; unifying the two types
is recorded as tech debt, not done here). No signature changes, so both
`_execute_plan` loops and `can_execute_next` callers are unaffected.
