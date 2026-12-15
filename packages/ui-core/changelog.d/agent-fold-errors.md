---
type: Changed
---

- `reduceAgentUiEvent` rejections say what to fix. Each error message names the
  field, the value it received, the valid values and the next step, for example
  `event.seq is 3 but snapshot.lastSeq is 1, so the next event must have seq 2.
  Fold the skipped events in order first.` The `code` values do not change.
- The `code` of a rejected `FoldResult` is typed as `AgentUiFoldErrorCode`
  instead of `string`. It stays assignable to `AgentUiProblem`.
