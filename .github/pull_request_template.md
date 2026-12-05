<!-- Thanks for contributing to @vllnt/ui. Fill in the sections below. -->

## Summary

<!-- 1-3 bullets: what changed and why -->
-
-

## Type of change

<!-- Pick one -->
- [ ] `feat` — new component or API
- [ ] `fix` — bug fix
- [ ] `docs` — documentation only
- [ ] `chore` — tooling / CI / deps
- [ ] `refactor` — no behavior change

## Screenshots / Visuals

<!-- For UI changes, drop screenshots or recordings here. -->

## Test plan

- [ ] `pnpm lint`
- [ ] `pnpm test:once`
- [ ] `pnpm -F @vllnt/ui test:visual` (if UI changed)
- [ ] Visual Diff check green, or every listed change is intended, named in this PR and approved with the `visual-change-approved` label
- [ ] `pnpm build`
- [ ] Manual verification:

## Breaking changes

<!-- If yes, describe migration path. Otherwise: "None." -->
None.

## Checklist

- [ ] Component(s) follow the conventions in [AGENTS.md](../AGENTS.md).
- [ ] UI changes follow [DESIGN.md](../DESIGN.md). Deviations:
- [ ] New exports added to `packages/ui/src/index.ts`.
- [ ] Tests added (unit + visual, as applicable).
- [ ] Changelog fragment added in `packages/ui/changelog.d/` (and root `changelog.d/` if the site should list it) for user-facing changes; `[Unreleased]` in `CHANGELOG.md` not edited.
- [ ] No `any`, `as`, `@ts-ignore`, or `eslint-disable` added.
