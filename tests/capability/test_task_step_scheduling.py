"""Regression tests for dependency-aware step scheduling.

Covers the canonical schedulers used by every multi-step execution path:

- ``aetheros_capability.models.Task.get_next_pending_step`` (used by
  ``CommandGateway._execute_plan``)
- ``aetheros_assistant.Task.get_next_ready_step`` (used by
  ``PersonalAssistantRuntime._execute_plan``)

``TaskStep.dependencies`` are step IDs (see the planner contract: the LLM
planning prompt asks for "list of step IDs this depends on"). These tests
pin that contract: string-ID dependencies must gate scheduling without
raising, unknown IDs must block (never schedule out of order), and legacy
integer entries keep their positional meaning.
"""

import pytest

from aetheros_capability.models import (
    Task as CapabilityTask,
    TaskState as CapabilityState,
    TaskStep as CapabilityStep,
)
from aetheros_assistant import (
    Task as AssistantTask,
    TaskState as AssistantState,
    TaskStep as AssistantStep,
)


def _cap_task(specs):
    task = CapabilityTask(goal="test goal")
    task.plan = [
        CapabilityStep(id=step_id, name=step_id, dependencies=list(deps))
        for step_id, deps in specs
    ]
    return task


def _assistant_task(specs):
    task = AssistantTask(goal="test goal")
    task.plan = [
        AssistantStep(id=step_id, name=step_id, dependencies=list(deps))
        for step_id, deps in specs
    ]
    return task


@pytest.mark.parametrize("make_task,next_fn", [
    (_cap_task, lambda t: t.get_next_pending_step()),
    (_assistant_task, lambda t: t.get_next_ready_step()),
])
class TestDependencyScheduling:
    def test_first_step_without_deps_is_ready(self, make_task, next_fn):
        task = make_task([("a", []), ("b", ["a"])])
        assert next_fn(task).id == "a"

    def test_linear_chain_executes_in_order(self, make_task, next_fn):
        task = make_task([("a", []), ("b", ["a"]), ("c", ["b"])])
        assert next_fn(task).id == "a"
        task.plan[0].state = task.plan[0].state.__class__.COMPLETED
        assert next_fn(task).id == "b"
        task.plan[1].state = task.plan[1].state.__class__.COMPLETED
        assert next_fn(task).id == "c"
        task.plan[2].state = task.plan[2].state.__class__.COMPLETED
        assert next_fn(task) is None

    def test_dependent_step_blocked_until_dep_completes(self, make_task, next_fn):
        task = make_task([("a", []), ("b", ["a"])])
        task.plan[0].state = task.plan[0].state.__class__.EXECUTING
        # "a" is running (not COMPLETED) so nothing is schedulable.
        assert next_fn(task) is None

    def test_diamond_waits_for_all_deps(self, make_task, next_fn):
        task = make_task([("a", []), ("b", []), ("c", ["a", "b"])])
        completed = task.plan[0].state.__class__.COMPLETED
        assert next_fn(task).id == "a"
        task.plan[0].state = completed
        assert next_fn(task).id == "b"
        task.plan[1].state = completed
        assert next_fn(task).id == "c"

    def test_unknown_dependency_blocks_without_crash(self, make_task, next_fn):
        task = make_task([("a", ["ghost-id"])])
        assert next_fn(task) is None
        assert not task.can_execute_next()

    def test_unknown_dep_does_not_starve_independent_steps(self, make_task, next_fn):
        task = make_task([("stuck", ["ghost-id"]), ("free", [])])
        assert next_fn(task).id == "free"

    def test_empty_plan_has_no_next_step(self, make_task, next_fn):
        task = make_task([])
        assert next_fn(task) is None
        assert not task.can_execute_next()

    def test_string_id_deps_do_not_raise(self, make_task, next_fn):
        # Exact regression for TypeError: '<' not supported between
        # instances of 'str' and 'int' once a depended-on step completes.
        task = make_task([("s1", []), ("s2", ["s1"])])
        completed = task.plan[0].state.__class__.COMPLETED
        task.plan[0].state = completed
        assert next_fn(task).id == "s2"

    def test_legacy_integer_dep_resolves_positionally(self, make_task, next_fn):
        task = make_task([("a", []), ("b", [0])])
        assert next_fn(task).id == "a"
        task.plan[0].state = task.plan[0].state.__class__.COMPLETED
        assert next_fn(task).id == "b"


def test_capability_scheduler_matches_assistant_scheduler():
    """Both canonical schedulers must agree on the same plan shape."""
    specs = [("a", []), ("b", ["a"]), ("c", ["a", "b"])]
    cap = _cap_task(specs)
    ast = _assistant_task(specs)
    assert cap.get_next_pending_step().id == ast.get_next_ready_step().id == "a"
    cap.plan[0].state = CapabilityState.COMPLETED
    ast.plan[0].state = AssistantState.COMPLETED
    assert cap.get_next_pending_step().id == ast.get_next_ready_step().id == "b"
