---
type: Added
---

- `@vllnt/ui-core/agent` exports `AgentUiFoldErrorCode` (the `code` of a
  rejected fold) and the part types `AgentUiToolPart`, `AgentUiTextPart`,
  `AgentUiSourceDetails`, `AgentUiToolFailure` and `AgentUiTerminalStatus`, so
  callers no longer rebuild them with `Extract<>`.
