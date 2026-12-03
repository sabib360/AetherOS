# AETHEROS MASTER 58367 — Evidence 00: Selected Capability & Rationale

## Selected target (priority #1: incorrect canonical task execution)

**Dependency-aware step scheduling in the canonical task pipeline.**
Multi-step plans whose steps declare `dependencies` as step IDs crashed the
scheduler instead of executing in order.

## Why this target over the alternatives

Per the mandated priority order:

1. **Incorrect/unreliable canonical task execution — SELECTED.** The defect
   breaks every multi-step plan that uses the documented dependency contract,
   in both canonical schedulers. Reproduced as a hard `TypeError` (evidence
   01). Independently testable with zero credentials/services.
2. Missing verification/truthful status — real adjacent gaps exist
   (empty-plan completion, leftover-step completion, `submit_*` returning
   `""`), but they are unreachable or cosmetic until execution itself works;
   recorded as next actions (evidence 07), not fixed here.
3. Broken transitions/cancellation/recovery — audited; `cancel()` narrowness
   noted but no crash or data-loss path found; lower value than the crash.
4. Capability-aware model routing — needs live providers to verify; blocked.
5. Specialist-agent delegation — traced working (leaf/orchestrator caps);
   live trace blocked on gateway creds.
6. Memory/skills blocking a verified workflow — no blocked workflow evidenced.
7. Other P0/P1 from 58366 — all remaining items are `BLOCKED_EXTERNAL`
   (gateway creds, mic, git provenance) or deferred design calls.

## Scope

Fix the schedulers; pin the ID contract with regression tests. No new
runtime, no planner/execution-engine changes, no renderer changes.
