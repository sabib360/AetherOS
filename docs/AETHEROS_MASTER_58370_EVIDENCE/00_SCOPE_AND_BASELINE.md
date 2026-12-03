# AETHEROS MASTER 58370 — Evidence 00: Scope & Baseline

## Baseline read before editing

- `AETHEROS_MASTER_58369_PAUSE_RESUME_REPORT.md` (`COMPLETE`) + evidence
  00 (harness verdict, D1–D3 gaps) + Fix Ledger 58369 entry.
- 58367/58368 reports, evidence, and closures (I-1, J-1/J-2/J-3, H-1).
- Python suites green on entry (74 capability tests); renderer baseline
  137 files / 908 vitest (58366).

## Track A verdict: BLOCKED (recorded, not worked around)

Presence-only checks, no values touched: `OPENAI/ANTHROPIC/OPENROUTER/
DEEPSEEK_API_KEY` all unset; `GEMINI/OLLAMA_API_KEY` names exist but no
values probed. `http://127.0.0.1:11434` unreachable, backend
`http://127.0.0.1:9120` unreachable — no running gateway exists to drive
a task, observe its ID/state/acks, or run a tool call. No mocks
substituted; no live claim. Continues to Track B independently.

## Track B scope (traced, then cut to real gaps)

- Canonical Python emitters (`task.completed`, `verification.started`,
  `tool.*`, `approval.required`, `intent/plan/context`): in-process
  `_emit_event` callbacks only — no transport to the renderer exists by
  design (desktop talks to `tui_gateway`, which exposes no task
  pause/resume surface; its "resume" is session reattach). No renderer
  wiring missing because no such channel is architected.
- Renderer task pause/resume = cron-job lifecycle over the narrow
  `window.aetherosDesktop.api` bridge (`/api/cron/jobs/*/pause|resume|
  trigger`, DELETE): Tasks view + Cron overlay + sidebar trigger, all
  sharing the `$cronJobs` atom (30s controller poll heals drift).
- Audited against all 10 required behaviors: ack-driven (no optimistic
  updates), id-matched application, error preservation, delete-filter
  (late ack is a map no-op), per-row busy intent, no subscriptions to
  leak. Two real gaps found (§01); everything else already correct —
  no diff manufactured for it.

## Closures preserved

58367 I-1, H-1, 58368 J-1/J-2/J-3, 58369 K-1/K-2/K-3: Python untouched
this mission (re-verified 74/74); renderer H-1 + scheduler/integrity
suites re-run.
