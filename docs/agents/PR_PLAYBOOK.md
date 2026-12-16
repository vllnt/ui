# PR Playbook

The canonical ship checklist. Mirrors the BLOCKING rules in [`RULES.md`](./RULES.md) but ordered as a runbook.

If any step fails, the PR stays in draft until fixed.

---

## 0. Branch + issue link

- Branch name follows `feat/`, `fix/`, `chore/`, `docs/`, `ci/`, `refactor/`.
- Reference an issue in the PR body: `Closes #N`, `Fixes #N`, or `Related to #N`. CI gate: `.github/workflows/pr-issue-link.yml`.

## 1. Diff sanity (R2)

```bash
git diff --stat origin/main...HEAD
```

Zero diff → close the branch. Don't ship a no-op.

## 2. Targeted gates (after each edit batch, and before every push)

```bash
pnpm preflight
```

It runs CI's cheap checks for the files changed since the merge-base with `origin/main` (registry drift and integrity, eslint on changed files, typecheck, guard tests, related tests and more) and prints a `fix:` line for each failure. The pre-push hook runs it too; `SKIP_PREFLIGHT=1 git push` skips it once ([AGENTS.md](../../AGENTS.md#pre-push-preflight)).

## 3. Workspace gates (R6 — before requesting merge)

All five must be green at HEAD:

```bash
pnpm -F @vllnt/ui lint
pnpm check:atomic
pnpm -F @vllnt/ui exec tsc --noEmit --project tsconfig.build.json
pnpm build
pnpm test:once
```

Touched-file passes alone are **not** ship-OK. If `tsc` is red package-wide, the PR is red package-wide.

## 4. UI evidence (R4)

For UI behavior changes:

```bash
pnpm -F @vllnt/ui test:visual
```

Plus, paste in the PR body **one of**:

- The exact verification command + its output, or
- A screenshot / recording from the current head.

Bare ticked checkboxes don't count.

### Visual diff (CI)

The **Visual Diff** check screenshots every Storybook story of the PR and of
the base branch on the same runner, in light and dark, and compares them pixel
by pixel. Components the PR touches also get open, hover, focus and 390 px
shots. The clock, React's scheduler, `Math.random`, CSS and SVG animations
are frozen, so two captures of one build match.

- It reports on every PR, so it can be a required check. A first job,
  **Visual Changes**, lists the PR's changed files (a rename counts as both
  paths) and checks them against the base branch's copy of
  `packages/ui/scripts/visual-diff/visual-paths.sh` (library source, themes,
  `packages/design` tokens, Storybook, Tailwind, PostCSS and CT config,
  `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `.node-version`,
  this workflow). When none matches, the Storybook jobs are skipped and
  **Visual Diff** passes at once with a notice. When the list cannot be
  checked (no base copy, base not fetchable), every job runs. A new file that
  can change rendered pixels belongs in that list; since the base copy
  decides, a PR that adds a path is itself judged by the old list.
- The workflow, the visual-diff scripts and the Storybook/CT config are in
  `.github/CODEOWNERS`: a PR that changes them needs the owner's review once
  code-owner review is required on `main`.

- A changed shot is taken up to twice more; one that matches only on a retry
  is listed as "Matched on retry" and does not fail. A shot that differs by 3
  pixels or fewer is listed as "Tiny" and does not fail either. Any other
  change fails the check.
- A story that throws (Storybook shows its error screen) or never renders is
  listed as "Failed to render" and fails the check, even when it is new. The
  `visual-change-approved` label cannot approve it: fix the story. If only the
  base build failed to render, re-run the whole workflow. A story that renders
  and crashes later (for example in an effect) is still screenshotted.
- The job summary lists each changed, removed or failed shot. The
  `visual-diff-*` artifacts hold a Playwright report (`html/index.html`) with
  the before, after and diff image of each.
- An unintended change is a regression: fix it.
- If every change is intended, name each one in the PR body, add the
  `visual-change-approved` label and re-run the **Visual Diff** job. Remove the
  label when a later push changes the visuals again.
- Locally: build both Storybooks (`pnpm -F @vllnt/ui build-storybook` on each
  checkout), then
  `pnpm -F @vllnt/ui visual:diff --base <main storybook-static> --head <storybook-static>`.
  Results go to `packages/ui/.visual-diff`.
- A story that cannot render the same way twice gets the `visual-skip` tag and
  a comment saying why.

### Bundle size (CI)

The **Check bundle size against main** step (Web Quality Gates (build and
package)) measures each
check in `packages/ui/scripts/size-budget.json` and compares it with main's
size of the same check. Nobody edits the budget file to get a PR through.

- **Reading it.** The log and the job summary show one row per check: main,
  this change, `change` (bytes, minified) and `gzip change`. A negative change
  is a saving and always passes; the `* (every export, up front)` line under
  the table is the total change. The first line says where main's size came
  from: the record CI's run on each main commit uploads (`size-report-<sha>`,
  accepted only from a run of this repository on exactly the PR's base
  commit), or, when that record is missing (main's run not finished yet, or
  it skipped the web lane), a build of the base commit in the job (about a
  minute more). A check that is new in the PR shows as `new check`; a check
  main has that the PR renamed or removed shows as `MISSING` with a warning,
  and is not compared: say why in the PR body.
- **Free growth.** Each check may grow by `freeGrowthBytes` (512 B) with no
  file edit.
- **Gzip gate.** gzip is the compression a server applies before it sends a
  file. Checks marked `"gateGzip": true` in `size-budget.json` also fail when
  the `gzip change` column is over the limit, even if `change` is under it.
  For other checks that column is shown only. An allowance's `bytes` raises
  the one limit both columns must fit; there is no separate gzip key.
- **More growth.** First try to shrink it: esbuild `--metafile` shows what
  grew; load a heavy dependency with `import()`; never import the package
  barrel from inside `src`. If the growth is intended, add the file the error
  names, `packages/ui/size-allowances/<branch>.json` (slashes become `-`; if
  main already has a file of that name, the error suggests `<branch>-2.json`):

  ```json
  {
    "reason": "Adds the Chart export, a new organism.",
    "bytes": { "* (every export, up front)": 5300 }
  }
  ```

  `bytes` maps a check name to the growth it accepts: it raises that check's
  limit to N bytes (never below the free 512 B). Only files your PR adds count; files already on
  main belong to earlier PRs. One file per branch, so two PRs never touch the
  same line. The reviewer sees the file and its reason in the diff.
- **Still absolute.** Every component and lib module stays under
  `perModule.maxBytes` (320 KB up front); `perModule.skip` takes a reason.
  `styles.css` with its `@import`s stays under its `stylesheets` cap
  (`scripts/check-css-size.mjs`, minified), which fails the PR: every page of
  an app loads it up front, so a stylesheet only some components need ships
  as its own export (as `flow-diagram.css` does) instead.
- **Ceilings.** Each check's `maxBytes` is a long-term ceiling, re-set at a
  release. The step reports headroom and warns when a check is over; it does
  not fail the PR.
- **Locally.** `pnpm -F @vllnt/ui build && pnpm -F @vllnt/ui size` compares
  with main's record for `git merge-base HEAD origin/main` through your `gh`
  login. Without a record it prints the sizes and ceilings and skips the
  change; CI measures it.

## 5. Story coverage

```bash
pnpm -F @vllnt/ui exec tsx scripts/verify-stories.ts
```

It checks story coverage, that each docs page's `## Import` block names real `@vllnt/ui` exports, and required story props, and also runs in CI (`storybook.yml`). Run it locally first.

## 6. Refresh PR body to match HEAD (R3)

After your final push, **rewrite** the PR body so it matches the current head:

- Validation commands actually run on this commit.
- Screenshots / recordings from this commit.
- CI status as-of-now.
- Listed components match the actual diff.

Stale claims block ship.

## 7. CHANGELOG (user-facing changes)

If the change is user-facing, add a fragment: `packages/ui/changelog.d/<slug>.md` with `type:` front matter (`Breaking` / `Changed` / `Added` / `Removed` / `Deprecated` / `Fixed` / `Security`) and the entry as a list item ([format](../../packages/ui/changelog.d/README.md)). Add a root `changelog.d/<slug>.md` too when the site or the GitHub Release notes should list it. Never edit `## [Unreleased]` in a `CHANGELOG.md`: `pnpm changelog:check` fails. `pnpm changelog:preview` shows the rendered section.

## 8. Mark ready

Only after steps 1–7 pass:

```bash
gh pr ready
```

## 9. Post-PR monitoring

Watch CI through to green. If a check fails:

- Diagnose the root cause (don't bypass with `--no-verify` or `eslint-disable`).
- Push a fix commit on the same branch.
- Re-run [step 6](#6-refresh-pr-body-to-match-head-r3).

## 10. Codex review (optional)

If Codex CLI is available + `OPENAI_API_KEY` is set, run it and include findings.

If not available, **omit the section entirely**. Don't paste *"Codex unavailable"* boilerplate. (R7)

---

## Anti-patterns

- ❌ "Targeted lint/tests passed; package-wide is red on pre-existing issues" → fix or escalate, don't normalize.
- ❌ Marking ready with stale PR body claims.
- ❌ Marking ready with zero diff vs `main`.
- ❌ Empty `## Manual verification` section.
- ❌ Skipping visual regression for "just a style tweak."
- ❌ Suppressing lint/typecheck errors instead of fixing the source.
