---
type: Added
---

- Add the optional `@vllnt/ui/adapters/ai-sdk` entry for projecting AI SDK chat messages and submitting tool approval decisions.
- Allocate ordinal IDs for text and reasoning. Give each tool invocation its own call ID, separate from content IDs, and bind approvals to the invocation that requested them.
- Keep tool approvals distinct when the SDK reuses an approval ID.
- Check the live `Chat` before submitting an approval decision. Refuse decisions and acknowledgements when the SDK has multiple waiting requests with the same approval ID.
