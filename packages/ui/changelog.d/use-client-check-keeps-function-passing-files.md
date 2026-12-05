---
type: Fixed
---
- **`check:use-client` keeps the directive on files that pass functions in
  JSX** (#1001) - function props and function children now count as a client
  need, and the needless-directive message asks for a react-server render
  proof instead of saying to delete the line.
