---
type: Changed
---
- **Action labels without a handler no longer render a button** (#1105) -
  `SubscriptionCard` and `WalletCard` show their primary or secondary action
  button only when you pass both the label (`primaryActionLabel`,
  `secondaryActionLabel`) and its handler (`onPrimaryAction`,
  `onSecondaryAction`). `ChatDockSection` shows "Open thread" only with
  `onOpenThread`. If you passed only a label, add the handler to keep the
  button; those buttons did nothing before.
