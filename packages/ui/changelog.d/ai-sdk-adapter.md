---
type: Added
---

- Add the optional `@vllnt/ui/adapters/ai-sdk` entry for projecting AI SDK chat messages, replaying ordered stream chunks, and submitting tool approval decisions.
- Preserve available SDK part IDs across text, reasoning, tools, and sources. Allocate suffixes for collisions within a message and retain those mappings in replay checkpoints.
- Scope replay tool lookups to the active assistant message. Allocate inline citations after ordered parts in both adapters, preserve buffered citations in checkpoints, and diagnose conflicting content for a source ID.
