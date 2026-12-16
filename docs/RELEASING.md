# Releasing @vllnt/ui

Stable releases are published by a maintainer pushing a `vX.Y.Z` tag on `main`; GitHub Actions does the rest. Canary builds ship automatically.

## Canary (automatic, on every push to `main`)

1. `ci.yml` + `publish.yml` run in parallel.
2. `publish.yml → quality` runs lint / typecheck / build / test.
3. `publish.yml → canary` renders the `changelog.d/` fragments into the `[Unreleased]` section of the packed `CHANGELOG.md` (`pnpm changelog:render`, in the CI checkout only), packs the library and publishes as `@vllnt/ui@{version}-canary.{short-sha}` to the public npm registry with signed provenance.

Consume the latest canary locally:

```bash
pnpm add @vllnt/ui@canary
```

## Release guard

`scripts/release-guard.mjs` is a checked-in, fail-closed guard used by both publishers. Canary modes require `refs/heads/main`. Stable requires the `refs/tags/v{version}` tag push for the exact `packages/ui` version, so a branch run or a mismatched tag can never publish `latest`. Stable accepts Web bases 0.3.x, 0.4.x and 0.5.x and rejects prereleases and every newer or unknown base (0.6.0 and up) before npm publication; a newer base needs a separately reviewed change to the guard. Canary modes also accept 0.6.x, the base main opens after the 0.5.0 cut; the owner approved 0.6.x canaries on 15 Dec 2026. Stable 0.6.0 is not approved: it needs its own reviewed change to the guard first. Both channels reject 0.7.0 and up. Core/Native canaries have their own base: the next minor after the stable version in their `package.json`, so `0.2.0` while the packages are on `0.1.x`. npm ranks `0.1.0-canary.N` below the stable `0.1.0`, so a canary cannot sit on the base of the stable it follows. There is no 1.x line: a 1.x package version publishes no canary. Their stable path is the separate `package-release` mode (see [Native stable release](#native-stable-release-core-and-native)). There is no input or repository-variable override.

Matching main pushes publish Web prereleases under `canary`, never `latest`. Core and Native canaries publish only when the owner sets their repository variables, which are unset by default (see Native canaries and `PR506_CANARY_GAP_REVIEW.md`). The guard does not grant publication authorization or prevent an npm account owner from publishing outside these workflows. The native manifest reports the stable package install (`pnpm add @vllnt/ui-native`); see Native stable release for the order of the merge and the tags.

The stable `release` job runs in the protected `npm-release` environment (required reviewer). A tag push therefore waits until a maintainer approves the deployment in the run page; nothing is published before that approval. The environment's deployment rules must allow `v*.*.*` tags, otherwise the tag run is rejected before any step runs.

The workflow file and guard that run are the ones in the tagged commit, so the ancestor-of-`main` check catches mistakes, not someone who can push tags. Restrict who can create `v*.*.*` tags with a repository tag ruleset, and confirm the tagged commit is on `main` when approving the deployment.

Run `node --test scripts/release-guard.test.mjs` to verify the guard, version derivation and workflow wiring. No publish command is executed by these tests.

## Stable release (PR-driven, no PAT)

The release workflow does not push commits to `main`. Version bumps land via normal PRs so branch protection stays in effect and no PAT / bypass is required.

### 1. Bump the version in a PR

Open a PR that:

- Updates `packages/ui/package.json` `"version"` to the new target (follow SemVer — see below).
- Updates `apps/registry/package.json` `"version"` to match.
- Runs `pnpm changelog:assemble x.y.z`, which folds the `changelog.d/` fragments of root `CHANGELOG.md` and `packages/ui/CHANGELOG.md` into a new `## [x.y.z] - <today, UTC>` section under the empty `[Unreleased]`, one heading per type, and deletes them. Edit the assembled section by hand afterwards (intro, component count delta). The release job runs `pnpm changelog:check --release` and fails while a fragment is left. A cut may land first as `## [x.y.z] - Unreleased` (`pnpm changelog:assemble x.y.z --date Unreleased`; the release job only needs the `## [x.y.z]` prefix). A fragment that merges after such a cut cannot be assembled again: `changelog:assemble` refuses because `## [x.y.z]` already exists. Move its entry into that section under the matching `###` heading by hand and delete the fragment, or the release job's `changelog:check --release` fails; the PR the tag points at must put the date there, because `packages/ui/CHANGELOG.md` ships in the npm tarball. `apps/registry/lib/changelog-structure.test.ts` fails when no `## [x.y.z]` section exists for the package version. Root `CHANGELOG.md` is the source used for the website, feeds, and GitHub Release notes.
- Syncs docs that name a count or version: component count in `README.md` + `packages/ui/README.md`, the `packages/ui/package.json` `"description"`, `docs/ARCHITECTURE.md`, and the ROADMAP status line. The count is `registry.items.length`; `apps/registry/lib/component-count.test.ts` guards the enforced surfaces (changelog snapshot, home copy, PWA manifest).

Advance `PUBLISHED_VERSION` in `apps/registry/scripts/inline-component-source.ts` only **after** the new version is live on npm `latest` (see step 3). The registry uses this baseline to determine which components can use the stable package npm installs by default.

Merge the PR normally. The canary workflow on `main` will immediately publish `@vllnt/ui@{x.y.z}-canary.{sha}` — a dress-rehearsal of the release tarball.

### 2. Tag the release

Pushing the tag is the release trigger; the workflow never creates tags. Tag the merged version-bump commit on `main`:

```bash
git fetch origin && git tag -a vX.Y.Z origin/main -m vX.Y.Z && git push origin vX.Y.Z
```

`origin/main` must still be the commit whose `packages/ui/package.json` carries `X.Y.Z`. Approve the pending `npm-release` deployment on the run page when the quality job has passed.

CI will:

- Run quality gates (lint / typecheck / build / test).
- Wait for a maintainer to approve the `npm-release` deployment; nothing below runs before that.
- Verify the tag. `release-guard.mjs stable` requires it to be exactly `v{x.y.z}` for the `packages/ui/package.json` version on a supported base, and the tagged commit must be an ancestor of `origin/main`.
- Read the `CHANGELOG.md` section headed exactly `## [{x.y.z}]` and use it as the GitHub Release notes. **Fails** if the section is missing.
- Fail while a `changelog.d/` fragment is left over (`pnpm changelog:check --release`): it would be missing from the notes.
- The dist-tag comes from `release-guard.mjs dist-tag`: `latest` only when the version is above the current npm `latest`; an older line (for example a 0.4.x maintenance release after 0.5.0) publishes under `release-<major>.<minor>`, so a tag on an old commit can never move `latest` backwards. A failed or empty `latest` lookup stops the run before publishing.
- `pnpm pack` and `npx --yes npm@11.18.0 publish --tag "$DIST_TAG" --provenance --access public`, skipped when that version is already on npm (`scripts/npm-published.sh`: only an exact version answer counts as published and only a registry E404 as unpublished; any other answer fails the run instead of risking a duplicate publish or a missed one). The pinned npm version avoids known provenance regressions while OIDC trusted publishing signs the attestation.
- Create the GitHub Release for the tag, skipped when it already exists.

After a transient failure, re-run the failed jobs of the tag run; the publish and release steps skip work that is already done. A tag that failed verification published nothing. Confirm that npm has no such version, then fix `main` through a PR and push a new tag (see [Rollback](#rollback) before deleting any tag).

### 3. Advance the registry's stable baseline (post-publish)

Once `@vllnt/ui@{x.y.z}` is live on npm `latest`, open a small follow-up PR that:

- Sets `PUBLISHED_VERSION` in `apps/registry/scripts/inline-component-source.ts` to `{x.y.z}`.
- Packs the published npm version, extracts it, and runs `pnpm -F @vllnt/ui-registry registry:snapshot-exports <extracted-package-dir> {x.y.z}`. Commit the resulting export snapshot.
- Runs `pnpm -F @vllnt/ui-registry registry:build` and commits the regenerated `registry.json` and `lib/component-metadata.json` (item versions and stable compatibility update). The `registry/default` shims are untracked build output and are regenerated on every build.

The `registry:check` and `registry:integrity` CI guards check the regenerated
registry and each item's imports. Items that need newer APIs still use the
`canary` dist-tag. Items whose imports are covered by the new stable snapshot
use the bare `@vllnt/ui` dependency automatically.

The integrity gate also type-checks stable-targeted items against the npm
tarball for the published stable baseline. Set `REGISTRY_UI_TARBALL` to the
path of that tarball to run the gate offline. If a stable export's signature is
too old, record the affected item and version in `STABLE_TYPE_GAPS` in
`inline-component-source.ts` so the item uses canary for that release.

## Native canaries

`@vllnt/ui-core` and `@vllnt/ui-native` have their own workflow, `.github/workflows/native-canary.yml`, with two independent publish paths. Each path has its own repository variable. A variable that is unset (the default) means the job is skipped, not failed, so nothing publishes until the owner turns a path on.

| Path | Repository variable | Publishes | Runs after |
| --- | --- | --- | --- |
| Core canary | `CORE_CANARY_PUBLISH_ENABLED=true` | `@vllnt/ui-core` | ui-core lint, typecheck, build, tests and `pack:check` only |
| Native pair | `NATIVE_CANARY_PUBLISH_ENABLED=true` | `@vllnt/ui-core` and `@vllnt/ui-native` | `pnpm ci:native`, including Expo Doctor |

Rules both paths share:

- Pushes to `main` only. The same guard, version scheme (`<next minor>-canary.<positive run>.sha<12 lowercase hex>`, for example `0.2.0-canary.42.shaaaaaaaaaaaa` while the packages are on 0.1.0), `canary` dist-tag (never `latest`), npm provenance and pinned `npm@11.18.0` as the Web publisher. No workflow dispatch, Git tag, GitHub Release or stable path exists.
- The logic lives in `scripts/publish-canary.sh` (`core` or `pair`). `scripts/release-guard.test.mjs` runs the real script against a fake registry, so no test can publish.
- Both packages must already exist on npm with a `latest` tag. A first upload gets an implicit `latest`, so the script refuses to publish a package that has none, and fails the run if `latest` moves.
- A run that is no longer the head of `main` stands down without publishing.
- After an upload the script waits until npm serves the version, because npm first answers "Your package is being processed and may take a few minutes". It polls with exponential backoff: the first delay is `CANARY_POLL_SECONDS` (default 5), doubling up to `CANARY_POLL_MAX_SECONDS` (default 30), with a total deadline of `CANARY_POLL_TIMEOUT_SECONDS` (default 360, 6 minutes). A version still missing at the deadline fails the run, with an error naming it and the time waited.
- Both publish jobs share one concurrency group (`native-canary-publish`, no cancel-in-progress), so a pair publish never overlaps a core publish. GitHub keeps one pending job per group, so a late job can replace a pending one; a replaced job shows as cancelled, not failed, and the next push to `main` publishes again.
- The workflow-level `permissions` stay `contents: read`. Only the publish jobs add `id-token: write`, and a test fails if the workflow default is widened.
- `pnpm-workspace.yaml` supply-chain policy (`minimumReleaseAge`, `trustPolicy`) is not touched by either path.

Core canary path. It installs only `@vllnt/ui-core` and its dependencies (no Expo) and never runs `ci:native` or Expo Doctor, so an Expo gate failure cannot hold it back. It uploads straight to `--tag canary` over OIDC, then checks that `latest` is unchanged and that `canary` points at the new version. A rerun of the same commit does not republish and never moves a newer `canary`.

Native pair path. It stays behind the native quality gate and publishes over OIDC only, straight to `canary`, exactly like the core path: no secret, no staging tag, no `npm dist-tag`. Core goes first, unless this commit's core version is already on npm (from the core path), in which case it is reused. Native goes up only after that exact core version is visible, and its tarball pins that exact core version, so the pair keeps working after core-only publishes. Once both versions are visible, the script checks for both packages that `canary` is the new version and `latest` is unchanged, and fails the run otherwise. If the native upload fails after core went up, the run fails and `@vllnt/ui-core@canary` is briefly ahead of `@vllnt/ui-native@canary`. That is harmless, because the native tarball pins its exact core version, and the next run uploads native.

Owner setup. The workflow does none of this, and nothing publishes until the variables in steps 4 and 5 are set:

1. Both packages must exist on npm with a `latest` tag. They do today (the bootstrap pre-release named below). An authorized npm owner must bootstrap any unpublished name by hand; an organization does not reserve package names and trusted publishing requires existing packages.
2. Create the GitHub environment `npm-native-canary` before the first run (a job that names a missing environment creates it unprotected). Deployment branches: `main` only. Add required reviewers only if you want every canary publish to wait for approval.
3. On npmjs.com, add a Trusted Publisher to each package: organization `vllnt`, repository `ui`, workflow filename `native-canary.yml`, environment `npm-native-canary`. Both jobs share the file and the environment, so one entry per package covers both paths. Do not rename the workflow file.
4. Core path: set the repository variable `CORE_CANARY_PUBLISH_ENABLED` to `true` (Settings, Secrets and variables, Actions, Variables).
5. Pair path, only when you accept it: set `NATIVE_CANARY_PUBLISH_ENABLED` to `true`. It needs no secret. Keep it off until Expo Doctor is green on `main`.

To stop publishing, delete or unset the variable. Never commit credentials.

Still open before the pair path should be trusted: a rerun that finds a version already on npm reuses it by name without checking its contents.

`pnpm ci:native`, which includes Expo Doctor for the Expo version pinned in `apps/native-catalog/package.json`, must pass on the reviewed commit. A physical Android/iOS and VoiceOver/TalkBack pass is not part of the release gate. It is listed under Known limitations in the `@vllnt/ui-native` 0.1.0 changelog, and the ui-native README and the Native docs page say the same.

Until the first stable is on npm, the only native release there is a manually bootstrapped pre-release (`0.1.0-canary.20260917105553.sha7466647a4ba5`) that reserves both package names. It has no build provenance, and npm's implicit `latest` tag points at it. The first stable tags (see Native stable release) move `latest` to `0.1.0` with provenance.

`packages/ui-native/registry.json` already reports `channel: "stable"`, `availability: "package"` and `installation.available: true` with the command `pnpm add @vllnt/ui-native`, and the website, llms files and MCP read it. Merge the release-preparation PR right before the tags, so what readers see matches what npm serves. Then run the fresh-install smoke test against the stable tarballs.

## Native stable release (core and native)

`.github/workflows/native-release.yml` publishes `@vllnt/ui-core` and `@vllnt/ui-native` to `latest` from their own tags, separate from Web's `vX.Y.Z`:

| Tag | Publishes |
| --- | --- |
| `ui-core-vX.Y.Z` | `@vllnt/ui-core` |
| `ui-native-vX.Y.Z` | `@vllnt/ui-native` |

Neither pattern matches Web's `v*.*.*` filter, and the Web workflow does not run for them.

Order: tag `ui-core-vX.Y.Z`, wait until it is visible on npm, then tag `ui-native-vX.Y.Z`. Native's `workspace:*` dependency on core is rewritten to the exact `packages/ui-core` version when packed. If that core version is not on npm, the native release fails with "tag ui-core-vX first" and publishes nothing.

Prerequisites (owner actions):

- The owner approves native publication. The canary variables in `native-canary.yml` do not affect this workflow.
- A trusted publisher on npm for each package (repository `vllnt/ui`, workflow `native-release.yml`, environment `npm-release`).
- The `npm-release` environment's deployment rules allow `ui-core-v*.*.*` and `ui-native-v*.*.*`, and a tag ruleset restricts who can create them.
- A release PR on `main` bumps `packages/<pkg>/package.json` and cuts `## [X.Y.Z] - YYYY-MM-DD` in `packages/<pkg>/CHANGELOG.md`, replacing any `- Unreleased` marker; the guard rejects a heading that still says Unreleased.

Tag the merged commit: `git fetch origin && git tag -a ui-core-vX.Y.Z origin/main -m ui-core-vX.Y.Z && git push origin ui-core-vX.Y.Z`.

`release-guard.mjs package-release` runs before the `npm-release` approval is requested and fails unless the version is stable `X.Y.Z`, equals the package version, the tagged commit is an ancestor of `origin/main`, and the package CHANGELOG has a `## [X.Y.Z]` heading that is not marked Unreleased (`## [X.Y.Z] - YYYY-MM-DD`, or a bare `## [X.Y.Z]`). The release job then packs, checks the manifest (name, version, exact core dependency, no `workspace:`), and runs `npm publish --tag latest --provenance` unless that version is already on npm (`scripts/npm-published.sh`; only a not-found answer counts as unpublished). Re-run failed jobs after a transient failure. The workflow creates no tags or GitHub Release.

## Versioning policy

- [SemVer](https://semver.org). Track API compatibility, not surface area — adding 50 new components is a **minor** bump if no existing exports break.
- A change is **major** only if any of the following break: exported component names, prop signatures of shipped components, CSS-variable contract, CVA variant keys.

## Before requesting a release

- `pnpm changelog:preview` lists the user-facing changes; the release PR assembles them. Use `cliff.toml` with git-cliff to cross-check them against the Conventional Commits.
- The canary built from the same commit passes and lists the expected components (check logs for the tarball manifest).
- Docs are in sync: component count in `README.md`, family tables in `packages/ui/README.md`, domain references (`ui.vllnt.com` / `storybook.vllnt.com`).
- The [Rollback](#rollback) plan works with the trusted-publisher setup. The owner checks, once before the first stable and again after any change to it:
  - `GOOD` is written in the release PR, and `npm owner ls @vllnt/ui` shows the owner who would run the commands.
  - `npm trust list @vllnt/ui` (npm 11.15 or newer, 2FA on) shows entries that let both jobs of `publish.yml` publish: the `canary` job, which runs without an environment, and the `release` job, which runs in the environment `npm-release`. Either one entry for repository `vllnt/ui` and workflow `publish.yml` with no environment covers both, or there are two entries, one with no environment and one with `npm-release`. A package can hold up to 10 trusted publishers, and the native packages already keep separate canary and release entries side by side.
  - Never replace the working canary entry with one that names only `npm-release`: canary publishing then fails at publish time (ENEEDAUTH). The first canary after any change must still publish.
  - The "Allow npm dist-tag" option is off on every entry, so a workflow cannot move `latest`.
  - The `npm-release` environment has a required reviewer and a deployment rule for `v*.*.*` tags, and the `v*.*.*` tag ruleset is active. `prevent_self_review` is off, so whoever pushes the tag can approve their own deployment. The owner decides whether a second reviewer is wanted.
  - The patch can be published through this path. The pointer moves in the rollback do not use it; they run from the owner's own npm login.

## Post-release verification

- The new version appears on <https://www.npmjs.com/package/@vllnt/ui>.
- The GitHub Release page exists under <https://github.com/vllnt/ui/releases>.
- The sigstore provenance entry is visible in the "Provenance" tab on npmjs and via the transparency log URL in the workflow output.
- `pnpm add @vllnt/ui@latest` in a fresh scratch repo resolves to the new version.

## Rollback

Withdraw, never delete. npm never lets a published version number be used again, even after `npm unpublish`, so a rollback moves pointers and adds warnings and removes nothing. Do not run `npm unpublish`; the only exception is a legal removal that the owner requests from npm support, which this plan does not cover.

Only the owner runs the npm commands and approves the patch release (see [Who acts](#5-who-acts)). The commands were checked against the npm 11.19.1 docs (`npm-deprecate`, `npm-dist-tag`, `npm-unpublish`, `npm-trust`). They run on the owner's machine, so the npm 11.18.0 pin of the publish jobs does not apply to them.

Set these before copying a command. A command pasted with a placeholder left in fails on the invalid version.

| Placeholder | Meaning |
| --- | --- |
| `BAD` | The version to withdraw. |
| `GOOD` | The last good stable. Note it in the release PR; before the release it is the `latest` of `npm dist-tag ls @vllnt/ui`. |
| `BAD_CANARY`, `GOOD_CANARY` | A bad canary version and the last good one, for example `X.Y.Z-canary.shaNNNNNNN`. |

### 1. Stop a bad stable

```bash
BAD=X.Y.Z
GOOD=A.B.C

# Move latest first: it stops new installs of BAD at once.
npm dist-tag add "@vllnt/ui@$GOOD" latest
# Then warn everyone who already has BAD or whose range still matches it.
npm deprecate "@vllnt/ui@$BAD" "$BAD is withdrawn: <one-line reason>. Use $GOOD."

# Check.
npm dist-tag ls @vllnt/ui
npm view "@vllnt/ui@$BAD" deprecated
npm view @vllnt/ui@latest version
```

- npm asks for a one-time password when the account has 2FA on writes; `--otp=<code>` passes it on the command line.
- The two commands are independent: `deprecate` does not move a dist-tag, and `dist-tag add` does not deprecate.
- Give `deprecate` the exact version. It also takes a range, and a range includes prereleases, so a loose range can mark good versions.
- Undo a mistaken deprecation with `npm deprecate "@vllnt/ui@$BAD" ""` or `npm undeprecate "@vllnt/ui@$BAD"`.
- `latest` going back only changes what an unpinned `npm install @vllnt/ui` gets. A range such as `^0.4.0` still matches `BAD` and a lockfile keeps it. npm prefers a version that is not deprecated, so once the patch exists a range moves to it. `^0.3.0` never matches 0.4.x.
- No workflow change is needed to release the patch. `release-guard.mjs dist-tag` compares with the current `latest`, now `GOOD`, so a higher patch takes `latest` back.
- Until `@vllnt/ui-core` and `@vllnt/ui-native` have a stable on npm, their `latest` is the bootstrap pre-release named in [Native canaries](#native-canaries), which is their `GOOD`. From the first stable on, `GOOD` is the last good stable. Use the same commands for each package. Native pins one exact core version, so withdraw both when the fault is in core.

### 2. Move the `canary` tag

Every `main` push that matches the `paths` of `publish.yml` publishes `{version}-canary.sha{short}` under `--tag canary`; a canary never takes `latest`. Find the last good canary with `npm view @vllnt/ui versions --json`, then:

```bash
BAD_CANARY=X.Y.Z-canary.shaNNNNNNN
GOOD_CANARY=A.B.C-canary.shaNNNNNNN

npm dist-tag add "@vllnt/ui@$GOOD_CANARY" canary
npm deprecate "@vllnt/ui@$BAD_CANARY" "bad canary: <one-line reason>. Use $GOOD_CANARY."
npm dist-tag ls @vllnt/ui
```

The next canary publish moves `canary` again, so this only holds until the revert PR below merges. That merge publishes a canary from a good tree and is the lasting fix. For `@vllnt/ui-core` and `@vllnt/ui-native` use the same two commands with their names. To stop their canaries meanwhile, unset `CORE_CANARY_PUBLISH_ENABLED` or `NATIVE_CANARY_PUBLISH_ENABLED` (see Owner setup above).

### 3. Git

1. Keep the tag of `BAD` (`v$BAD`). Do not delete or move it: the GitHub Release, the provenance entry and the published tarball all point at it. Diagnose a partial tag and npm publication before retrying anything.
2. Revert on `main` through a PR. Branch from `origin/main` and `git revert` the commits that broke the release, not the version bump. Never force-push `main`.
3. Cut the patch with the normal [stable release](#stable-release-pr-driven-no-pat) steps: bump `packages/ui/package.json` and `apps/registry/package.json` to the patch, add `## [x.y.z]` to `CHANGELOG.md` and `packages/ui/CHANGELOG.md` naming `BAD` and why it was withdrawn, merge, then push `vX.Y.Z` on the merge commit. `scripts/release-guard.test.mjs` pins the current `packages/ui` version, so the same PR updates it. The guard accepts only 0.3.x, 0.4.x and 0.5.x, so the patch stays on the line it fixes.
4. Optional: mark the GitHub Release of `BAD` as a pre-release, and say which version replaces it: `gh release edit "v$BAD" --prerelease --notes-file <file>`.

### 4. Consumers, registry and shadcn

- **Apps that use `@vllnt/ui`** (the Maia and PaaS apps and the others). Each app's maintainer pins back to `GOOD` with an exact version and no caret, then runs the app's build and tests: `pnpm add --save-exact @vllnt/ui@GOOD` or `npm install --save-exact @vllnt/ui@GOOD`. An app that already uses an API only `BAD` has reverts that code in the same PR. A lockfile keeps `BAD` until it changes, whatever `latest` says. When the patch is live, the app moves to it with another exact pin. An app that follows `@canary` pins one exact canary version until `canary` is healthy.
- **Native apps** pin `@vllnt/ui-native` to an exact version. Its exact core dependency follows.
- **Registry installs.** Moving npm `latest` back changes what fresh stable installs resolve. If the registry baseline was already advanced to `BAD`, open a PR that sets `PUBLISHED_VERSION` back to `GOOD`, run `pnpm -F @vllnt/ui-registry registry:build`, and commit the regenerated `registry.json` and `lib/component-metadata.json`. Advance it again to the patch once the patch is live. `scripts/release-guard.test.mjs` pins the current value, so change it there in the same PR.
- **shadcn installs** copy files into the app. After pinning the app to `GOOD`, add the affected stable item again once the registry serves compatible files.

### 5. Who acts

| Action | Needs | Who |
| --- | --- | --- |
| `npm dist-tag add`, `npm deprecate` | A package owner logged in to npm with 2FA | The owner only |
| Approve the `npm-release` deployment of the patch tag run | A required reviewer of the `npm-release` environment | The owner or another required reviewer |
| Push the patch tag `vX.Y.Z` | The tag ruleset for `v*.*.*` | The owner |
| Revert PR, patch version PR, `PUBLISHED_VERSION` PR | A normal PR | An agent may prepare and open them; a maintainer merges |
| App pins in consumer repositories | Write access to that repository | Each app's maintainer |

No agent runs `npm dist-tag`, `npm deprecate`, `npm unpublish` or `npm trust`, and no agent approves the deployment. An agent may run the read-only commands (`npm view`, `npm dist-tag ls`, `npm owner ls`) to check the state, and may draft the exact commands and the deprecation message for the owner.

The rollback does not run in CI. A trusted-publisher token runs `npm publish` and `npm stage publish`. It runs `npm dist-tag` only when the option "Allow npm dist-tag" is on for that entry; that option is off by default and needs npm 11.21.0 or newer, while the publish jobs pin 11.18.0. `npm deprecate` is not in the list of commands trusted publishing supports (docs.npmjs.com/trusted-publishers, read 2026-11-30). Keep the option off, so only publishing the patch goes through GitHub Actions, and do not give a workflow an npm token to change that.
