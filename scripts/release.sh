#!/usr/bin/env bash
# Overbug release helper: security gate -> rebuild -> commit -> tag -> push -> GitHub release.
# Usage: ./scripts/release.sh vX.Y.Z   (run from the repo root)
#
# PREREQUISITE: run the security loop (agent fan-out over OWASP ASVS L2 / API
# Top 10 / Web Top 10) and confirm every agent PASSES before releasing. This
# script enforces the automated gate (audit + typecheck + test + build) but the
# agent-driven audit is a manual step the coordinator runs first.
set -euo pipefail

cd "$(dirname "$0")/.."

TAG="${1:-}"
if [ -z "$TAG" ]; then
  echo "usage: $0 vX.Y.Z" >&2
  exit 1
fi
case "$TAG" in
  v[0-9]*.[0-9]*.[0-9]*) ;;
  *) echo "error: '$TAG' must look like vX.Y.Z (e.g. v0.3.0)" >&2; exit 1 ;;
esac

VERSION="${TAG#v}"

echo "== 1/6 security gate (audit + typecheck + test + build) =="
pnpm audit || { echo "error: pnpm audit found vulnerabilities; fix before releasing" >&2; exit 1; }
pnpm run typecheck
pnpm run test
pnpm run build

echo "== 2/6 rebuild the widget bundle =="
pnpm --filter @overbug/widget build

echo "== 3/6 copy the IIFE bundle into the tracked cdn/ path =="
cp packages/widget/dist/index.global.js cdn/overbug.global.js

if ! grep -q "$VERSION" cdn/overbug.global.js; then
  echo "error: cdn/overbug.global.js does not carry '$VERSION' (bump the version stamp in report.ts first)" >&2
  exit 1
fi

echo "== 4/6 commit + tag =="
git add cdn/overbug.global.js
git commit -m "Release $TAG: rebuild CDN bundle" || echo "(no changes to commit, continuing)"
git tag "$TAG"

echo "== 5/6 push =="
git push
git push --tags

echo "== 6/6 create the GitHub release =="
if command -v gh >/dev/null 2>&1; then
  NOTES_FILE="$(mktemp)"
  # Pull this version's CHANGELOG section (header + body up to the next "## ").
  awk -v ver="$VERSION" '
    $0 ~ ("^## " ver " ") { found=1; print; next }
    found && /^## / { exit }
    found { print }
  ' CHANGELOG.md > "$NOTES_FILE"
  # A short title suffix from the header ("## 0.5.1 (date) - <desc>").
  DESC="$(awk -v ver="$VERSION" '
    $0 ~ ("^## " ver " ") {
      line = $0
      sub(/^## [0-9]+\.[0-9]+\.[0-9]+ \([^)]*\) - /, "", line)
      print line
      exit
    }
  ' CHANGELOG.md)"
  TITLE="$TAG${DESC:+ - $DESC}"
  if [ -s "$NOTES_FILE" ]; then
    gh release create "$TAG" --title "$TITLE" --notes-file "$NOTES_FILE" --latest
  else
    echo "warning: no CHANGELOG section for $VERSION; creating the release without notes" >&2
    gh release create "$TAG" --title "$TITLE" --latest
  fi
  rm -f "$NOTES_FILE"
else
  echo "warning: gh CLI not found; skipping the GitHub release (tag pushed only)" >&2
fi

cat <<EOF

Released $TAG (tag + GitHub release). Finish by:
  1. bumping the version stamp in packages/widget/src/version.ts if needed
  2. updating the @$TAG pins in README.md, docs/INSTALL.md, and cdn/README.md
  3. adding a CHANGELOG entry (add it BEFORE running this script so the release
     notes are captured; otherwise the release is created without notes)
EOF
