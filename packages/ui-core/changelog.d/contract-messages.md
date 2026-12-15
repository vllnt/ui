---
type: Changed
---

- `validateComponentContracts` words each problem as one sentence with the path,
  the value received and what to use next, for example
  `components.button.props.size.default is "huge"; use one of "sm", "md", "lg".`
  An unknown key lists the keys that exist, a wrong `platforms` key lists the
  platforms, and a wrong intent lists the intents. A platform prop that restates
  a shared prop says which type, values or default to use. The list still has
  one entry per problem, an empty list still means a valid file, and the same
  inputs are rejected as before. Text and names longer than 60 characters are
  cut and end in `…`, so a value of any length cannot flood a message; the value
  shown in a `validateSceneSpec` message is cut the same way.
