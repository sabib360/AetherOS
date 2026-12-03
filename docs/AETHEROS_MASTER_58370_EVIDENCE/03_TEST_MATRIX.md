# AETHEROS MASTER 58370 — Evidence 03: Test Matrix

## Renderer/event integration (new, real jsdom render tests)

- Valid pause ack updates the correct row; out-of-order trigger+pause acks
  each apply to their own row (`tasks-ack-ordering`, test 1).
- Second row's activity cannot re-enable a row in flight — pre-fix this
  assertion fails (single slot overwritten); post-fix passes (test 1).
- Rejected request: store untouched, row re-enabled, single submission
  (test 2).
- Late ack after external removal: no resurrection, controls absent
  (test 3). (Same-row delete-while-busy is unclickable by construction —
  verified during development; the test uses the poll-equivalent path.)
- Paused rows offer resume: unit pins + render test 1's post-pause
  `Resume Alpha` control (covers L-2 composition).
- Listener cleanup: N/A — these flows are request/response, no
  subscriptions exist (verified by inspection, not claimed as tested).
- H-1 intact: `command-gateway.test.ts` re-run; no submission-guard
  changes. Task-ID/completion behavior: Python suites re-run unchanged.

## Backend/live boundary

- 58369 production-loop tests: re-run (in 74/74 capability pass).
- 58367/58368 suites: re-run unchanged (in 74/74).
- Live pause-during-tool-call: **blocked** (Track A prerequisites absent);
  no mock labeled live. The deterministic flight test from 58369 remains
  the strongest available evidence for in-flight stop semantics.

## Pre-fix red evidence

- L-1: code-demonstrated slot overwrite (test asserts the guarded
  behavior; pre-fix the row re-enables).
- L-2: caught live by the new render test (`Resume Alpha` absent pre-fix;
  suite red until the matrix fix) — genuine fail-before-fix observed
  during this mission.
