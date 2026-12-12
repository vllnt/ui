---
type: Added
---

- Add the optional `@vllnt/ui/adapters/ai-sdk` entry for projecting AI SDK chat messages, replaying ordered stream chunks, and submitting tool approval decisions.
- Allocate ordinal IDs for text and reasoning, and keep tool IDs separate from content IDs. Replay checkpoints preserve the mappings across continuations.
