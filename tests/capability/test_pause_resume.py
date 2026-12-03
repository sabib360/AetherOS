"""Regression tests for pause/resume re-entry safety (Master 58369).

Evidence levels used here:
- Real production-loop tests: A7/A8 run the actual ``_launch_loop`` /
  ``_continue_task_loop`` / ``_execute_plan`` code on worker threads,
  synchronized with ``threading.Event`` (no sleeps, no timing guesses —
  timeouts only bound test failure).
- State-machine unit tests: direct drives of pause/resume/finalize with
  hand-built tasks (no runtime init, no credentials, no gateway).
- Boundary stubs (documented per test): the tool engine and the thread
  launcher are stubbed where the behavior under test is the control logic,
  not tool execution or thread scheduling.

Master 58367 (scheduling), 58368 (completion/identity), and H-1 suites are
re-run separately; they are not duplicated here.
"""

import threading

import pytest

import aetheros_capability.command_gateway as gateway_module
from aetheros_capability.command_gateway import CommandGateway
from aetheros_capability.models import (
    ExecutionResult,
    Task as GatewayTask,
    TaskState as GatewayState,
    TaskStep as GatewayStep,
)
from aetheros_assistant import (
    PersonalAssistantRuntime,
    Task as AssistantTask,
    TaskState as AssistantState,
    TaskStep as AssistantStep,
)


# --------------------------------------------------------------------------
# Helpers
# --------------------------------------------------------------------------

def _astep(step_id, state, **kwargs):
    return AssistantStep(id=step_id, name=step_id, state=state, **kwargs)


def _gstep(step_id, state, **kwargs):
    return GatewayStep(id=step_id, name=step_id, state=state, **kwargs)


def _passing_checks():
    return {
        "tool_success": {"passed": True, "required": True},
        "non_empty_output": {"passed": True, "required": False},
    }


def _fresh_runtime():
    return PersonalAssistantRuntime({})


class _StubEngine:
    """Deterministic tool-boundary stub."""

    def __init__(self, outcomes=True):
        self.outcomes = outcomes if isinstance(outcomes, list) else [outcomes]
        self.calls = []

    def execute_step(self, step, task):
        self.calls.append(step.id)
        ok = self.outcomes.pop(0) if self.outcomes else True
        return ExecutionResult(
            step_id=step.id,
            success=ok,
            output={"ok": True} if ok else {"error": "boom"},
            error=None if ok else "boom",
        )

    def attempt_recovery(self, step, error):
        return None


class _BlockingEngine(_StubEngine):
    """Blocks inside the first engine call until released (flight tests)."""

    def __init__(self):
        super().__init__(outcomes=[])
        self.entered = threading.Event()
        self.release = threading.Event()
        self.second_call = threading.Event()

    def execute_step(self, step, task):
        self.calls.append(step.id)
        if len(self.calls) == 1:
            self.entered.set()
            if not self.release.wait(timeout=10):
                return ExecutionResult(
                    step_id=step.id, success=False,
                    output={"error": "harness timeout"}, error="harness timeout",
                )
        else:
            self.second_call.set()
        return ExecutionResult(
            step_id=step.id, success=True, output={"ok": True}, error=None
        )


def _join(thread, task_id=""):
    thread.join(timeout=10)
    assert not thread.is_alive(), f"loop thread stuck for {task_id}"


# --------------------------------------------------------------------------
# Assistant: pause bail-out (D1 regression pin)
# --------------------------------------------------------------------------

class TestAssistantPauseBail:
    def test_paused_loop_runs_no_steps_and_keeps_state(self):
        rt = _fresh_runtime()
        engine = _StubEngine(True)
        rt._execution_engine = engine
        task = AssistantTask(
            goal="work",
            plan=[_astep("a", AssistantState.CREATED),
                  _astep("b", AssistantState.CREATED)],
            state=AssistantState.PAUSED,
        )
        rt._execute_plan(task)
        assert engine.calls == []
        assert task.state == AssistantState.PAUSED
        assert all(s.state == AssistantState.CREATED for s in task.plan)

    def test_pause_acknowledged_and_idempotent(self):
        rt = _fresh_runtime()
        task = AssistantTask(goal="work", state=AssistantState.EXECUTING)
        rt._tasks[task.id] = task
        assert rt.pause(task.id) is True
        assert task.state == AssistantState.PAUSED
        assert rt.pause(task.id) is False
        assert task.state == AssistantState.PAUSED


# --------------------------------------------------------------------------
# Assistant: resume controls
# --------------------------------------------------------------------------

class TestAssistantResumeControls:
    @pytest.mark.parametrize("state", [
        AssistantState.CREATED,
        AssistantState.EXECUTING,
        AssistantState.COMPLETED,
        AssistantState.FAILED,
        AssistantState.CANCELLED,
    ])
    def test_resume_refused_unless_paused(self, state):
        rt = _fresh_runtime()
        launches = []
        rt._launch_loop = lambda task, entry: launches.append(entry) or True
        task = AssistantTask(goal="work", state=state)
        rt._tasks[task.id] = task
        assert rt.resume(task.id) is False
        assert launches == []
        assert task.state == state

    @pytest.mark.parametrize("state", [
        AssistantState.COMPLETED,
        AssistantState.FAILED,
        AssistantState.CANCELLED,
    ])
    def test_terminal_states_reject_pause(self, state):
        rt = _fresh_runtime()
        task = AssistantTask(goal="work", state=state)
        rt._tasks[task.id] = task
        assert rt.pause(task.id) is False
        assert task.state == state

    def test_double_resume_launches_single_loop(self):
        rt = _fresh_runtime()
        launches = []
        rt._launch_loop = lambda task, entry: launches.append((task.id, entry)) or object()
        task = AssistantTask(
            goal="work",
            plan=[_astep("a", AssistantState.COMPLETED, verification_result=_passing_checks())],
            state=AssistantState.PAUSED,
        )
        rt._tasks[task.id] = task
        assert rt.resume(task.id) is True
        assert rt.resume(task.id) is False
        assert len(launches) == 1
        assert launches[0][0] == task.id
        # Same task object, identity and progress untouched by the controls.
        assert rt.get_task(task.id) is task
        assert task.plan[0].state == AssistantState.COMPLETED

    def test_resume_rolls_back_when_owner_alive(self):
        rt = _fresh_runtime()
        rt._launch_loop = lambda task, entry: None  # owner still active
        task = AssistantTask(goal="work", state=AssistantState.PAUSED)
        rt._tasks[task.id] = task
        assert rt.resume(task.id) is False
        assert task.state == AssistantState.PAUSED

    def test_failed_task_cannot_pause_or_resume(self):
        rt = _fresh_runtime()
        launches = []
        rt._launch_loop = lambda task, entry: launches.append(entry) or True
        task = AssistantTask(
            goal="work",
            plan=[_astep("a", AssistantState.FAILED, error="boom")],
            state=AssistantState.FAILED,
            error="boom",
        )
        rt._tasks[task.id] = task
        assert rt.pause(task.id) is False
        assert rt.resume(task.id) is False
        assert launches == []
        assert task.error == "boom"

    def test_cancel_during_pause_then_resume_refused(self):
        rt = _fresh_runtime()
        engine = _StubEngine(True)
        rt._execution_engine = engine
        task = AssistantTask(
            goal="work",
            plan=[_astep("a", AssistantState.CREATED)],
            state=AssistantState.PAUSED,
        )
        rt._tasks[task.id] = task
        assert rt.cancel(task.id) is True
        assert task.state == AssistantState.CANCELLED
        assert rt.resume(task.id) is False
        rt._execute_plan(task)
        assert engine.calls == []
        rt._finalize_task(task)
        assert task.state == AssistantState.CANCELLED


# --------------------------------------------------------------------------
# Assistant: real production-loop tests (threads + events, no sleeps)
# --------------------------------------------------------------------------

class TestAssistantLiveLoop:
    def test_launch_loop_refuses_second_live_loop(self):
        rt = _fresh_runtime()
        entered = threading.Event()
        release = threading.Event()

        def entry(task):
            entered.set()
            release.wait(timeout=10)

        task = AssistantTask(goal="work", state=AssistantState.EXECUTING)
        first = rt._launch_loop(task, entry)
        assert first is not None
        assert entered.wait(timeout=10)
        assert rt._launch_loop(task, entry) is None
        release.set()
        _join(first, task.id)
        # Ownership released: a later loop may start.
        assert rt._launch_loop(task, entry) is not None
        release.set()

    def test_pause_flight_refuse_bail_resume_continuity(self):
        # Pause while step A runs; competing resume refused; loop bails
        # preserving PAUSED; resume continues B (ID-dependent on A) with no
        # repeat of A; task completes with stable identity.
        rt = _fresh_runtime()
        engine = _BlockingEngine()
        rt._execution_engine = engine
        completed_events = []
        done = threading.Event()
        rt.add_event_listener(
            lambda event: (
                completed_events.append(event),
                done.set() if event.get("state") == AssistantState.COMPLETED.value else None,
            )
        )
        task = AssistantTask(
            goal="work",
            plan=[
                _astep("a", AssistantState.CREATED),
                _astep("b", AssistantState.CREATED, dependencies=["a"]),
            ],
            state=AssistantState.EXECUTING,
        )
        rt._tasks[task.id] = task

        original = rt._launch_loop(task, rt._continue_task_loop)
        assert original is not None
        assert engine.entered.wait(timeout=10)

        assert rt.pause(task.id) is True
        # Competing resume while the original loop is still in flight: refused.
        assert rt.resume(task.id) is False
        assert task.state == AssistantState.PAUSED
        assert engine.calls == ["a"]

        engine.release.set()
        _join(original, task.id)
        # Bail-out preserved PAUSED; B untouched; A done exactly once.
        assert task.state == AssistantState.PAUSED
        assert task.plan[0].state == AssistantState.COMPLETED
        assert task.plan[1].state == AssistantState.CREATED
        assert engine.calls == ["a"]

        assert rt.resume(task.id) is True
        assert done.wait(timeout=10)
        assert task.state == AssistantState.COMPLETED
        assert engine.calls == ["a", "b"]
        assert task.id == rt.get_task(task.id).id
        assert any(e.get("state") == AssistantState.COMPLETED.value for e in completed_events)

    def test_continue_task_loop_preserves_and_completes(self):
        # Single-threaded continuation: no rebuild, no repeat, no skip.
        rt = _fresh_runtime()
        engine = _StubEngine(True)
        rt._execution_engine = engine
        task = AssistantTask(
            goal="work",
            plan=[
                _astep("a", AssistantState.COMPLETED,
                       verification_result=_passing_checks()),
                _astep("b", AssistantState.CREATED, dependencies=["a"]),
            ],
            state=AssistantState.PAUSED,
        )
        rt._tasks[task.id] = task
        rt._continue_task_loop(task)
        assert engine.calls == ["b"]
        assert task.state == AssistantState.COMPLETED
        assert rt._build_result(task).verified is True


# --------------------------------------------------------------------------
# Gateway mirrors
# --------------------------------------------------------------------------

class TestGatewayPauseResume:
    def _gateway(self):
        return CommandGateway(
            {"enable_background_tasks": False, "auto_start_tasks": False}
        )

    def test_pause_ack_idempotent_and_widened(self):
        gw = self._gateway()
        task = GatewayTask(goal="work", state=GatewayState.OBSERVING)
        gw._tasks[task.id] = task
        assert gw.pause_task(task.id) is True
        assert task.state == GatewayState.PAUSED
        assert gw.pause_task(task.id) is False

    def test_paused_loop_runs_no_steps(self, monkeypatch):
        gw = self._gateway()
        engine = _StubEngine(True)
        monkeypatch.setattr(gateway_module, "get_execution_engine", lambda: engine)
        task = GatewayTask(
            goal="work",
            plan=[_gstep("a", GatewayState.CREATED)],
            state=GatewayState.PAUSED,
        )
        gw._execute_plan(task)
        assert engine.calls == []
        assert task.state == GatewayState.PAUSED

    def test_resume_continuation_completes_without_repeat(self, monkeypatch):
        gw = self._gateway()
        engine = _StubEngine(True)
        monkeypatch.setattr(gateway_module, "get_execution_engine", lambda: engine)
        task = GatewayTask(
            goal="work",
            plan=[
                _gstep("a", GatewayState.COMPLETED,
                       verification_result=_passing_checks()),
                _gstep("b", GatewayState.CREATED, dependencies=["a"]),
            ],
            state=GatewayState.PAUSED,
        )
        gw._tasks[task.id] = task
        gw._continue_task_loop(task)
        assert engine.calls == ["b"]
        assert task.state == GatewayState.COMPLETED

    def test_double_resume_single_launch_and_rollback(self):
        gw = self._gateway()
        launches = []
        gw._launch_loop = lambda task, entry: launches.append(task.id) or object()
        task = GatewayTask(goal="work", state=GatewayState.PAUSED)
        gw._tasks[task.id] = task
        assert gw.resume_task(task.id) is True
        assert gw.resume_task(task.id) is False
        assert launches == [task.id]

        gw._launch_loop = lambda task, entry: None
        task.state = GatewayState.PAUSED
        assert gw.resume_task(task.id) is False
        assert task.state == GatewayState.PAUSED

    def test_cancel_during_pause_then_resume_refused(self, monkeypatch):
        gw = self._gateway()
        engine = _StubEngine(True)
        monkeypatch.setattr(gateway_module, "get_execution_engine", lambda: engine)
        task = GatewayTask(
            goal="work",
            plan=[_gstep("a", GatewayState.CREATED)],
            state=GatewayState.PAUSED,
        )
        gw._tasks[task.id] = task
        assert gw.cancel_task(task.id) is True
        assert gw.resume_task(task.id) is False
        gw._execute_plan(task)
        assert engine.calls == []
        gw._finalize_task(task)
        assert task.state == GatewayState.CANCELLED

    @pytest.mark.parametrize("state", [
        GatewayState.COMPLETED,
        GatewayState.FAILED,
        GatewayState.CANCELLED,
    ])
    def test_terminal_rejects_pause_and_resume(self, state):
        gw = self._gateway()
        launches = []
        gw._launch_loop = lambda task, entry: launches.append(entry) or True
        task = GatewayTask(goal="work", state=state)
        gw._tasks[task.id] = task
        assert gw.pause_task(task.id) is False
        assert gw.resume_task(task.id) is False
        assert launches == []
        assert task.state == state
