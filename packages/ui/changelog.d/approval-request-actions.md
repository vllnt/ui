---
type: Added
---
- **ApprovalRequest composes edit and retry controls** (#672) - Pass an actions
  slot for host-owned controls and an interrupt ID to keep the request pending
  until the host acknowledges its decision. Focus returns after a failed send
  or moves to the settled status.
