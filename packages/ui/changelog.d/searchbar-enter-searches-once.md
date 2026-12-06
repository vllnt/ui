---
type: Fixed
---

- **`SearchBar` searches once on Enter** (#1097) - typing a query and pressing
  Enter called `onSearch` (or updated the `search` URL parameter) twice: once
  on submit and again when the 300 ms typing debounce fired. Submitting now
  cancels the pending debounce. Pressing Enter or Search still searches every
  time, even for a query the debounce already sent.
