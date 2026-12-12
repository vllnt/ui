---
type: Added
---

- Add the optional `@vllnt/ui/adapters/ai-sdk` entry for projecting AI SDK chat messages, replaying ordered stream chunks, and submitting tool approval decisions.
- Preserve available SDK part IDs across text, reasoning, tools, and sources. Allocate suffixes for collisions within a message and retain those mappings in replay checkpoints.
- Scope replay tool lookups to the active assistant message. During projection, allocate ordered parts before inline citations within each SDK step so a citation cannot displace an intervening tool and its approval.
