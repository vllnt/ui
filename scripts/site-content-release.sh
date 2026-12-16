#!/usr/bin/env bash
# Usage: site-content-release.sh stable|canary <@vllnt/ui version> <archive dir>
# Attaches ui-site-content-<version>.tar.gz and its .sha256 (written by
# `pnpm site:content <dir> --archive <archive dir>`) to a GitHub release
# (docs/site-content.md):
#   stable: the existing v<version> release (the publish job creates it).
#   canary: the rolling `canary` prerelease. Moves the `canary` tag to GITHUB_SHA,
#           creates the prerelease if missing, uploads, then deletes older
#           ui-site-content-* assets.
# Needs GH_TOKEN and GH_REPO (owner/name); canary also needs GITHUB_SHA.
# The only ref this script ever writes is refs/tags/canary (a constant below);
# it never touches v* tags, npm or dist-tags.
set -euo pipefail

CHANNEL=${1:-}
VERSION=${2:-}
DIR=${3:-}
VERSION_RE='^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$'
usage() {
  echo "Usage: site-content-release.sh stable|canary <version> <archive dir>" >&2
  exit 2
}
[[ "$VERSION" =~ $VERSION_RE && -n "$DIR" ]] || usage
case "$CHANNEL" in
  stable) [[ "$VERSION" != *-* ]] || usage ;;
  canary) [[ "$VERSION" == *-canary.* ]] || usage ;;
  *) usage ;;
esac
: "${GH_REPO:?GH_REPO must name the repository (owner/name)}"

ARCHIVE="ui-site-content-${VERSION}.tar.gz"
# The checksum file must match the archive before anything is uploaded.
(cd "$DIR" && sha256sum --check --strict "${ARCHIVE}.sha256")
FILES=("${DIR}/${ARCHIVE}" "${DIR}/${ARCHIVE}.sha256")

if [ "$CHANNEL" = stable ]; then
  TAG="v${VERSION}"
  gh release view "$TAG" --json tagName > /dev/null
  gh release upload "$TAG" "${FILES[@]}" --clobber
  echo "Attached ${ARCHIVE} to ${TAG}"
  exit 0
fi

readonly CANARY_TAG=canary
[[ "${GITHUB_SHA:-}" =~ ^[0-9a-f]{40}$ ]] || { echo "GITHUB_SHA must be a full commit SHA" >&2; exit 2; }
# Move the rolling tag. Only this one lightweight tag is force-updated, through the
# refs API (no local git); the v*.*.* tag ruleset never applies to it.
if gh api "repos/${GH_REPO}/git/ref/tags/${CANARY_TAG}" > /dev/null 2>&1; then
  gh api --method PATCH "repos/${GH_REPO}/git/refs/tags/${CANARY_TAG}" \
    -f sha="$GITHUB_SHA" -F force=true > /dev/null
else
  gh api --method POST "repos/${GH_REPO}/git/refs" \
    -f ref="refs/tags/${CANARY_TAG}" -f sha="$GITHUB_SHA" > /dev/null
fi

NOTES="Rolling canary site content for @vllnt/ui@${VERSION} (commit ${GITHUB_SHA}). Replaced on every canary publish; see docs/site-content.md."
if gh release view "$CANARY_TAG" --json tagName > /dev/null 2>&1; then
  gh release edit "$CANARY_TAG" --prerelease --title "$CANARY_TAG" --notes "$NOTES"
else
  gh release create "$CANARY_TAG" --verify-tag --prerelease --latest=false \
    --title "$CANARY_TAG" --notes "$NOTES"
fi

# Upload first, then drop older archives, so the release always holds one.
gh release upload "$CANARY_TAG" "${FILES[@]}" --clobber
gh release view "$CANARY_TAG" --json assets --jq '.assets[].name' | while read -r NAME; do
  case "$NAME" in
    "$ARCHIVE" | "${ARCHIVE}.sha256") ;;
    ui-site-content-*) gh release delete-asset "$CANARY_TAG" "$NAME" --yes ;;
  esac
done
echo "Attached ${ARCHIVE} to ${CANARY_TAG}"
