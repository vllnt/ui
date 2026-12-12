---
type: Added
---

- Add the optional `@vllnt/ui/adapters/ai-sdk` entry for projecting AI SDK chat messages, replaying ordered stream chunks, and submitting tool approval decisions.
- Preserve available SDK part IDs across text, reasoning, tools, and sources. Allocate suffixes for collisions within a message and retain those mappings in replay checkpoints.
- Scope replay tool lookups to the active assistant message. Publish inline citations after the message's ordinary parts, in text-start order. Preserve pending citations and reported source conflicts across checkpoint restores.
