# AETHEROS MASTER 58367 — Evidence 05: Live vs Mocked Coverage

- **Exercised for real:** both schedulers' actual code paths with real
  `Task`/`TaskStep` objects (no mocks in the new tests); real import chain
  (`aetheros_assistant` + `aetheros_capability`) under the repo venv.
- **Mocked:** nothing — zero mocks in the new test file.
- **Not exercised (honest):** live gateway sessions, model routing,
  provider fallback, tool invocation, STT/TTS, packaged launch. The
  execution-loop callers (`CommandGateway._execute_plan`,
  `PersonalAssistantRuntime._execute_plan`) were not run end-to-end because
  they require tool infrastructure/credentials; the fixed schedulers are
  their gating primitive and are covered directly.
