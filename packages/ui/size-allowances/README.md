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
PR accepts: it raises that check's limit to N bytes (never below the free
512 B). If main already has a file named after your branch, use
`<branch>-2.json` (the failure message suggests the free name). Only files the PR adds count, so files from merged PRs stay as the
record of why the package grew. The size check prints the file name and its
content when it fails. See
[Bundle size (CI)](../../../docs/agents/PR_PLAYBOOK.md#bundle-size-ci).
