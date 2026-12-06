---
type: Fixed
---
- **A closed Sidebar drawer stays out of the Tab order before hydration**
  (#1029) - on a narrow screen, the server HTML now keeps the off-screen
  drawer invisible until React knows the viewport. Before, a phone visitor
  could Tab into its hidden links while the page loaded, or for good if
  JavaScript failed. Wide screens are unchanged. No API change.
