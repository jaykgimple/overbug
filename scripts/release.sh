#!/usr/bin/env bash
# Overbug release helper: rebuild the CDN bundle, commit, tag, and push.
# Usage: ./scripts/release.sh vX.Y.Z   (run from the repo root)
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

echo "== 1/4 rebuild the widget bundle =="
pnpm --filter @overbug/widget build

echo "== 2/4 copy the IIFE bundle into the tracked cdn/ path =="
cp packages/widget/dist/index.global.js cdn/overbug.global.js

if ! grep -q "$VERSION" cdn/overbug.global.js; then
  echo "error: cdn/overbug.global.js does not carry '$VERSION' (bump the version stamp in report.ts first)" >&2
  exit 1
fi

echo "== 3/4 commit + tag =="
git add cdn/overbug.global.js
git commit -m "Release $TAG: rebuild CDN bundle" || echo "(no changes to commit, continuing)"
git tag "$TAG"

echo "== 4/4 push =="
git push
git push --tags

cat <<EOF

Released $TAG. Finish by:
  1. bumping the report payload version stamp in packages/widget/src/report.ts if needed
  2. updating the @$TAG pins in README.md, docs/INSTALL.md, and cdn/README.md
  3. adding a CHANGELOG entry
EOF
