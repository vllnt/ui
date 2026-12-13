---
type: Added
---

- Add the optional `@vllnt/ui/adapters/ai-sdk` entry for projecting AI SDK chat messages and submitting tool approval decisions.
- Allocate ordinal IDs for text and reasoning. Give each tool invocation its own call ID, separate from content IDs, and bind approvals to the invocation that requested them.
- Keep tool approvals distinct when the SDK reuses an approval ID.
- Block approval decisions and acknowledgements while pending tools share an SDK approval ID.
