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
`<branch>-2.json` (the failure message suggests the free name). Only files the
PR adds count, so files from merged PRs stay as the record of why the package
grew. The size check prints the file name and its content when it fails.

## Gzip growth

gzip is the compression a server applies before it sends a file, so the gzip
size is close to what a user downloads. Checks marked `"gateGzip": true` in
`../scripts/size-budget.json` gate their gzip growth as well as their raw
(minified) growth. The larger of the two must fit the limit. So a PR can fail
on gzip growth while its raw growth is under 512 B, or the other way round.

There is no separate gzip key. A check's `bytes` entry raises one limit, and
both the raw and the gzip growth must fit under it. For example, if Select
grows by 300 B raw and 650 B gzip, it fails (650 B is over 512 B). This file
lets it pass, because both 300 B and 650 B fit under 700 B:

```json
{
  "reason": "Select gains type-ahead search.",
  "bytes": { "Select (5 parts)": 700 }
}
```

The failure message suggests this number for you: the larger growth, rounded
up to the next 100 B.

See
[Bundle size (CI)](../../../docs/agents/PR_PLAYBOOK.md#bundle-size-ci).
