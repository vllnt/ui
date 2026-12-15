---
type: Added
---

- `@vllnt/ui-core/agent` exports `AgentUiFoldErrorCode` (the `code` of a
  rejected fold) and the part types `ToolPart`, `StreamedPart`, `SourceDetails`,
  `ToolFailure` and `AgentUiTerminalStatus`, so callers no longer rebuild them
  with `Extract<>`.
