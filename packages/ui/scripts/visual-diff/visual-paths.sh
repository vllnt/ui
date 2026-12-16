#!/usr/bin/env bash
# Decide whether a change can alter what Storybook renders.
#
# Reads changed file paths on stdin, NUL-separated (`git diff -z`, so paths
# with spaces, newlines or non-ASCII characters arrive unquoted), prints the
# ones that can change rendered pixels, and exits 0 when there is at least
# one, 1 when there is none. Any other exit is an error.
#
#   git diff --name-only --no-renames -z origin/main HEAD | bash visual-paths.sh
#
# CI (.github/workflows/storybook.yml, job `changes`) runs the BASE branch's
# copy of this file, so a PR cannot loosen the list that judges it. Keep the
# input (NUL-separated paths) and exit codes stable: the workflow and this
# script come from different commits.
#
# When in doubt, add the path: a missed path lets a pixel change merge unseen,
# an extra one only costs a CI run.
set -euo pipefail

found=1
while IFS= read -r -d '' path || [ -n "$path" ]; do
  case "$path" in
    # Library source, stories, themes and the build config that Storybook
    # and Playwright CT read.
    packages/ui/src/* | packages/ui/themes/* | packages/ui/styles.css) ;;
    packages/ui/.storybook/* | packages/ui/playwright/* | packages/ui/scripts/*) ;;
    packages/ui/package.json | packages/ui/tsconfig.json) ;;
    packages/ui/tailwind.config.ts | packages/ui/postcss.config.mjs) ;;
    packages/ui/playwright-ct.config.ts) ;;
    # Design tokens: src/design-tokens.stories.tsx imports tokens.json.
    packages/design/*) ;;
    # Dependencies and toolchain: a hand-made upgrade can change pixels too.
    package.json | pnpm-lock.yaml | pnpm-workspace.yaml | .node-version) ;;
    # The gate itself.
    .github/workflows/storybook.yml | scripts/check-rybbit-tag.mjs) ;;
    *) continue ;;
  esac
  printf '%s\n' "$path"
  found=0
done
exit "$found"
