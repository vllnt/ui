---
type: Added
---
- **Action handlers on `ChatDockSection`, `SubscriptionCard` and `WalletCard`**
  (#1105) - `ChatDockSection` takes `onOpenThread`, and `SubscriptionCard` and
  `WalletCard` take `onPrimaryAction` and `onSecondaryAction`. Each one is
  optional and is called when its button is clicked or pressed with Enter or
  Space. Pass it with the matching label to show the button.
