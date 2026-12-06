---
type: Deprecated
---
- **`AgentActivity` `labels.collapse`** (#1052) - the details toggle keeps one
  name, from `labels.expand`, and `aria-expanded` tells whether the details
  are open, so `collapse` is no longer read. It stays in
  `AgentActivityLabels` for every 0.x release and leaves no earlier than the
  next major, listed under Breaking. To migrate, delete it.
