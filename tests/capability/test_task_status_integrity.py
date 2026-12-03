"""Regression tests for truthful task status, identity, and completion.

Covers the Master 58368 in-scope defects against real runtime logic
(no mocks of the behavior under test):

- Assistant completion contract: ``PersonalAssistantRuntime._verify_results``,
  ``_finalize_task``, ``_build_result``.
- Assistant task-ID propagation: ``execute`` / ``submit_*`` / ``get_task`` /
  ``cancel``. (Execution itself is boundary-stubbed; ID wiring is real.)
- Assistant ``_execute_plan``: cancellation bail, failure stop, blocked
  leftovers (engine stubbed at the tool boundary only).
- Gateway completion contract: ``CommandGateway._finalize_task`` and
  ``submit`` identity (processing stubbed at the pipeline boundary only).

Master 58367 scheduler behavior and H-1 are covered by
``test_task_step_scheduling.py`` and the renderer suite respectively;
they are re-run, not reimplemented, here.
"""

import pytest

from aetheros_capability.command_gateway import (
    CommandGateway,
    TaskRequest,
    TaskSource,
)
from aetheros_capability.models import (
    ExecutionResult,
    Task as GatewayTask,
    TaskState as GatewayState,
    TaskStep as GatewayStep,
)
from aetheros_assistant import (
    AssistantRequest,
    PersonalAssistantRuntime,
    RequestSource,
    Task as AssistantTask,
    TaskState as AssistantState,
    TaskStep as AssistantStep,
)


def _assistant_step(step_id, state, verification=None, error=None, **kwargs):
    return AssistantStep(
        id=step_id,
        name=step_id,
        state=state,
        verification_result=verification,
        error=error,
        **kwargs,
    )


def _passing_checks():
    return {
        "tool_success": {"passed": True, "required": True},
        "non_empty_output": {"passed": True, "required": False},
    }


def _fresh_runtime():
    """Uninitialized runtime: safe without credentials, hardware, or gateway."""
    return PersonalAssistantRuntime({})


class TestAssistantCompletionContract:
    def test_empty_plan_cannot_complete(self):
        rt = _fresh_runtime()
        task = AssistantTask(goal="do nothing", plan=[])
        rt._verify_results(task)
        assert task.state == AssistantState.FAILED
        assert task.error
        result = rt._build_result(task)
        assert result.status == "failed"
        assert result.verified is False

    def test_all_completed_with_passing_checks_completes(self):
        rt = _fresh_runtime()
        task = AssistantTask(
            goal="work",
            plan=[
                _assistant_step("a", AssistantState.COMPLETED, _passing_checks()),
                _assistant_step("b", AssistantState.COMPLETED, _passing_checks()),
            ],
        )
        rt._verify_results(task)
        assert task.state == AssistantState.COMPLETED
        result = rt._build_result(task)
        assert result.status == "completed"
        assert result.verified is True

    def test_leftover_unfinished_step_is_partial_not_completed(self):
        rt = _fresh_runtime()
        task = AssistantTask(
            goal="work",
            plan=[
                _assistant_step("a", AssistantState.COMPLETED, _passing_checks()),
                _assistant_step("b", AssistantState.CREATED, dependencies=["ghost"]),
            ],
        )
        rt._verify_results(task)
        assert task.state == AssistantState.PARTIAL
        result = rt._build_result(task)
        assert result.status == "partial"
        assert result.verified is False

    def test_failed_step_is_failed_and_not_counted(self):
        rt = _fresh_runtime()
        task = AssistantTask(
            goal="work",
            plan=[
                _assistant_step("a", AssistantState.COMPLETED, _passing_checks()),
                _assistant_step("b", AssistantState.FAILED, error="boom"),
            ],
        )
        rt._verify_results(task)
        assert task.state == AssistantState.FAILED
        assert task.error == "boom"
        result = rt._build_result(task)
        assert result.status == "failed"
        assert result.verified is False
        assert "1/2" in result.summary

    def test_failed_verification_check_is_not_success(self):
        rt = _fresh_runtime()
        task = AssistantTask(
            goal="work",
            plan=[
                _assistant_step(
                    "a",
                    AssistantState.COMPLETED,
                    {"tool_success": {"passed": False, "required": True}},
                ),
            ],
        )
        rt._verify_results(task)
        assert task.state == AssistantState.FAILED
        assert rt._build_result(task).verified is False

    def test_build_result_never_vacuous_on_empty_plan(self):
        # Pins the exact 58367-reported lie shape: even if a task object
        # ever reaches COMPLETED with no steps, verified must be False.
        rt = _fresh_runtime()
        task = AssistantTask(goal="nothing", plan=[], state=AssistantState.COMPLETED)
        assert rt._build_result(task).verified is False

    @pytest.mark.parametrize("state", [
        AssistantState.FAILED,
        AssistantState.CANCELLED,
        AssistantState.WAITING_FOR_APPROVAL,
        AssistantState.PAUSED,
    ])
    def test_finalize_preserves_externally_owned_states(self, state):
        rt = _fresh_runtime()
        calls = []
        original = rt._verify_results
        rt._verify_results = lambda task: (calls.append(task.id), original(task))
        task = AssistantTask(
            goal="work",
            plan=[_assistant_step("a", AssistantState.COMPLETED, _passing_checks())],
            state=state,
            error="kept" if state == AssistantState.FAILED else None,
        )
        rt._finalize_task(task)
        assert task.state == state
        assert calls == []
        if state == AssistantState.FAILED:
            assert task.error == "kept"

    @pytest.mark.parametrize("state", [
        AssistantState.EXECUTING,
        AssistantState.OBSERVING,
        AssistantState.VERIFYING,
    ])
    def test_finalize_reaches_verification_on_post_execution_states(self, state):
        # The old `if task.state == EXECUTING` guard was dead whenever
        # _execute_plan left OBSERVING/VERIFYING behind. The new guard
        # must demonstrably run verification for every post-execution state.
        rt = _fresh_runtime()
        calls = []
        original = rt._verify_results
        rt._verify_results = lambda task: (calls.append(task.id), original(task))
        task = AssistantTask(
            goal="work",
            plan=[_assistant_step("a", AssistantState.COMPLETED, _passing_checks())],
            state=state,
        )
        rt._finalize_task(task)
        assert calls == [task.id]
        assert task.state == AssistantState.COMPLETED
        assert task.completed_at is not None

    def test_finalize_turns_empty_execution_into_failure(self):
        rt = _fresh_runtime()
        task = AssistantTask(goal="nothing", plan=[], state=AssistantState.EXECUTING)
        rt._finalize_task(task)
        assert task.state == AssistantState.FAILED
        assert task.error


class _StubEngine:
    """Tool-boundary stub: deterministic success/failure per call."""

    def __init__(self, outcomes):
        self.outcomes = list(outcomes)
        self.calls = []

    def execute_step(self, step, task):
        from aetheros_capability.models import ExecutionResult as ER
        self.calls.append(step.id)
        ok = self.outcomes.pop(0) if self.outcomes else True
        return ER(
            step_id=step.id,
            success=ok,
            output={"ok": True} if ok else {"error": "boom"},
            error=None if ok else "boom",
        )

    def attempt_recovery(self, step, error):
        return None


class TestAssistantExecutePlan:
    def test_cancelled_task_runs_no_steps(self):
        rt = _fresh_runtime()
        rt._execution_engine = _StubEngine([True])
        task = AssistantTask(
            goal="work",
            plan=[_assistant_step("a", AssistantState.CREATED)],
            state=AssistantState.CANCELLED,
        )
        rt._execute_plan(task)
        assert rt._execution_engine.calls == []
        assert task.state == AssistantState.CANCELLED
        rt._finalize_task(task)
        assert task.state == AssistantState.CANCELLED

    def test_failure_stops_plan_and_marks_failed(self):
        rt = _fresh_runtime()
        rt._execution_engine = _StubEngine([False, True])
        task = AssistantTask(
            goal="work",
            plan=[
                _assistant_step("a", AssistantState.CREATED),
                _assistant_step("b", AssistantState.CREATED),
            ],
            state=AssistantState.EXECUTING,
        )
        rt._execute_plan(task)
        assert rt._execution_engine.calls == ["a"]
        assert task.plan[0].state == AssistantState.FAILED
        assert task.plan[1].state == AssistantState.CREATED
        assert task.state == AssistantState.FAILED
        assert task.error == "boom"

    def test_blocked_steps_stay_unfinished_then_partial(self):
        rt = _fresh_runtime()
        rt._execution_engine = _StubEngine([True])
        task = AssistantTask(
            goal="work",
            plan=[_assistant_step("a", AssistantState.CREATED, dependencies=["ghost"])],
            state=AssistantState.EXECUTING,
        )
        rt._execute_plan(task)
        assert rt._execution_engine.calls == []
        assert task.plan[0].state == AssistantState.CREATED
        rt._finalize_task(task)
        assert task.state == AssistantState.PARTIAL


def _executing_runtime():
    """Runtime with init skipped and execution coil-stubbed at the boundary.

    Only the execution outcome is stubbed (one successful step); task
    creation, ID assignment, result building, and registry storage are real.
    """
    rt = PersonalAssistantRuntime({})
    rt._initialized = True

    def _fake_execute(task):
        task.plan = [_assistant_step("a", AssistantState.COMPLETED, _passing_checks())]
        task.state = AssistantState.COMPLETED
        task.completed_at = task.completed_at

    rt._execute_task = _fake_execute
    return rt


class TestAssistantTaskIdentity:
    @pytest.mark.parametrize("submit,source,goal", [
        ("submit_chat", RequestSource.CHAT, "hello"),
        ("submit_voice", RequestSource.VOICE, "take notes"),
        ("submit_jarvis", RequestSource.JARVIS, "status"),
    ])
    def test_submit_returns_retrievable_task_id(self, submit, source, goal):
        rt = _executing_runtime()
        task_id = getattr(rt, submit)(goal)
        assert task_id
        task = rt.get_task(task_id)
        assert task is not None
        assert task.id == task_id
        assert task.goal == goal
        assert task.request.source == source

    def test_result_task_id_matches_registry(self):
        rt = _executing_runtime()
        request = AssistantRequest(source=RequestSource.CHAT, user_input="hi")
        result = rt.execute(request)
        assert result.task_id
        assert rt.get_task(result.task_id) is not None
        assert rt.get_task(result.task_id).id == result.task_id

    def test_automation_path_propagates_task_id(self):
        rt = _executing_runtime()
        rt._start_task_async = lambda task: None
        task_id = rt.submit_automation("nightly", {"k": "v"})
        assert task_id
        task = rt.get_task(task_id)
        assert task is not None
        assert task.request.source == RequestSource.AUTOMATION
        request = AssistantRequest(source=RequestSource.AUTOMATION, user_input="bg")
        result = rt.execute(request)
        assert result.status == "waiting"
        assert result.task_id == request.id
        assert rt.get_task(result.task_id) is not None

    def test_cancel_and_unknown_id_preserve_identity(self):
        rt = _executing_runtime()
        rt._start_task_async = lambda task: None
        task_id = rt.submit_automation("job")
        assert rt.cancel(task_id) is True
        task = rt.get_task(task_id)
        assert task.state == AssistantState.CANCELLED
        assert rt._build_result(task).status == "cancelled"
        assert rt.cancel("does-not-exist") is False
        assert rt.get_task("does-not-exist") is None


class TestGatewayCompletionContract:
    def _gateway(self):
        return CommandGateway(
            {"enable_background_tasks": False, "auto_start_tasks": False}
        )

    def _step(self, step_id, state, verification=None, error=None):
        return GatewayStep(
            id=step_id, name=step_id, state=state,
            verification_result=verification, error=error,
        )

    def test_full_success_completes(self):
        gw = self._gateway()
        task = GatewayTask(
            goal="work",
            plan=[self._step("a", GatewayState.COMPLETED, _passing_checks())],
            state=GatewayState.VERIFYING,
        )
        gw._finalize_task(task)
        assert task.state == GatewayState.COMPLETED

    def test_empty_plan_fails_not_completes(self):
        gw = self._gateway()
        task = GatewayTask(goal="nothing", plan=[], state=GatewayState.VERIFYING)
        gw._finalize_task(task)
        assert task.state == GatewayState.FAILED
        assert task.error

    def test_leftover_steps_fail_not_complete(self):
        gw = self._gateway()
        task = GatewayTask(
            goal="work",
            plan=[
                self._step("a", GatewayState.COMPLETED, _passing_checks()),
                self._step("b", GatewayState.CREATED),
            ],
            state=GatewayState.VERIFYING,
        )
        gw._finalize_task(task)
        assert task.state == GatewayState.FAILED
        assert "1/2" in task.error

    def test_failed_task_state_preserved_with_error(self):
        gw = self._gateway()
        task = GatewayTask(
            goal="work",
            plan=[self._step("a", GatewayState.FAILED, error="tool blew up")],
            state=GatewayState.FAILED,
            error="tool blew up",
        )
        gw._finalize_task(task)
        assert task.state == GatewayState.FAILED
        assert task.error == "tool blew up"

    def test_cancelled_state_preserved(self):
        gw = self._gateway()
        task = GatewayTask(
            goal="work",
            plan=[self._step("a", GatewayState.COMPLETED, _passing_checks())],
            state=GatewayState.CANCELLED,
        )
        gw._finalize_task(task)
        assert task.state == GatewayState.CANCELLED

    def test_submit_preserves_identity_end_to_end(self):
        # Processing is stubbed at the pipeline boundary; submission,
        # task creation, handle issuance, and registry storage are real.
        gw = self._gateway()
        gw._process_task = lambda task: None
        request = TaskRequest(source=TaskSource.CHAT, user_intent="hello")
        handle = gw.submit(request)
        assert handle.task_id == request.id
        assert gw.get_task(handle.task_id).goal == "hello"
        assert gw.get_task_handle(handle.task_id).task_id == request.id
        chat_handle = gw.submit_chat("second")
        assert gw.get_task(chat_handle.task_id).goal == "second"

    def test_cancel_unknown_id_returns_false(self):
        gw = self._gateway()
        assert gw.cancel_task("does-not-exist") is False
