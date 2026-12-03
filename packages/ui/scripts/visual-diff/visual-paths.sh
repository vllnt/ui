#!/usr/bin/env bash
# Decide whether a change can alter what Storybook renders.
#
# Reads changed file paths (one per line) on stdin, prints the ones that can
# change rendered pixels, and exits 0 when there is at least one, 1 when there
# is none. CI (.github/workflows/storybook.yml, job `changes`) runs the
# Storybook and Visual Diff jobs only when this exits 0.
#
#   git diff --name-only origin/main HEAD | bash visual-paths.sh
#
# When in doubt, add the path: a missed path lets a pixel change merge unseen,
# an extra one only costs a CI run.
set -euo pipefail

found=1
while IFS= read -r path || [ -n "$path" ]; do
  case "$path" in
    # Library source, stories, themes and the build config that Storybook
    # and Playwright CT read.
    packages/ui/src/* | packages/ui/themes/* | packages/ui/styles.css) ;;
    packages/ui/.storybook/* | packages/ui/playwright/*) ;; # THROWAWAY: scripts/* dropped
    packages/ui/package.json | packages/ui/tsconfig.json) ;;
    packages/ui/tailwind.config.ts | packages/ui/postcss.config.mjs) ;;
    packages/ui/playwright-ct.config.ts) ;;
    # Dependencies and toolchain: a hand-made upgrade can change pixels too.
    package.json | pnpm-lock.yaml | pnpm-workspace.yaml | .node-version) ;;
    # The gate itself.
    scripts/check-rybbit-tag.mjs) ;; # THROWAWAY: workflow dropped
    *) continue ;;
  esac
  echo "$path"
  found=0
done
exit "$found"
