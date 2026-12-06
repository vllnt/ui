---
type: Fixed
---
- **`ChatDockSection`, `SubscriptionCard` and `WalletCard` no longer render
  dead buttons** (#1105) - the "Open thread" button and the two card action
  buttons took keyboard focus but did nothing, because they had no handler.
  Each button now renders only when its handler is passed (see Added), so no
  dead control sits in the tab order. A card that gets `primaryActionLabel` or
  `secondaryActionLabel` without the matching handler shows no button for it.
