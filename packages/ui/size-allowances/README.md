# Size allowances

A PR whose bundle checks grow more than `freeGrowthBytes` (512 B) over main
adds one file here, named after its branch (`t3/add-chart` becomes
`t3-add-chart.json`):

```json
{
  "reason": "Adds the Chart export, a new organism.",
  "bytes": { "* (every export, up front)": 5300 }
}
```

`bytes` maps a check name from `../scripts/size-budget.json` to the growth the
PR accepts. Only files the PR adds count, so files from merged PRs stay as the
record of why the package grew. The size check prints the file name and its
content when it fails. See
[Bundle size (CI)](../../../docs/agents/PR_PLAYBOOK.md#bundle-size-ci).
