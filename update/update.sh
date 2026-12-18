#!/usr/bin/env bash
#
# Overbug self-host update helper.
#
# Updates a self-hosted Overbug widget bundle (overbug.global.js) to the latest
# release. This script is OPTIONAL and completely separate from the widget and
# server: an org that does not want the update capability can delete this
# update/ directory (or this file) and Overbug keeps working unchanged.
#
# Usage:
#   ./update.sh <path-to-installed-overbug.global.js>
#
# Example:
#   ./update.sh /srv/myapp/public/overbug.global.js
#
# What it does:
#   1. Detects the installed version (from the version stamp in the bundle).
#   2. Resolves the latest Overbug release tag from GitHub.
#   3. If newer, downloads the bundle from jsDelivr, verifies its version, and
#      replaces the installed file (keeping a .bak of the old one).
#
# Requirements: bash, curl, git (for `git ls-remote`), and network access to
# github.com + cdn.jsdelivr.net.

set -euo pipefail

REPO="jaykgimple/overbug"
CDN="https://cdn.jsdelivr.net/gh/${REPO}"

# --- 1. Locate the installed bundle -------------------------------------------
BUNDLE="${1:-}"
if [[ -z "$BUNDLE" || ! -f "$BUNDLE" ]]; then
  echo "usage: $0 <path-to-installed-overbug.global.js>" >&2
  exit 1
fi

# --- 2. Detect the installed version ------------------------------------------
installed="$(grep -oE '0\.[0-9]+\.[0-9]+' "$BUNDLE" | head -1 || true)"
if [[ -z "$installed" ]]; then
  echo "error: could not detect an Overbug version in $BUNDLE" >&2
  exit 1
fi

# --- 3. Resolve the latest release tag ----------------------------------------
latest_tag="$(git ls-remote --tags --refs "https://github.com/${REPO}.git" \
  | sed 's|.*refs/tags/||' \
  | grep -E '^v[0-9]+\.[0-9]+\.[0-9]+$' \
  | sort -V | tail -1 || true)"
if [[ -z "$latest_tag" ]]; then
  echo "error: could not resolve the latest Overbug release tag" >&2
  exit 1
fi
latest="${latest_tag#v}"

# --- 4. Compare ---------------------------------------------------------------
if [[ "$installed" == "$latest" ]]; then
  echo "Overbug is up to date (v$installed)."
  exit 0
fi

# --- 5. Download the latest bundle --------------------------------------------
tmp="$(mktemp)"
trap 'rm -f "$tmp"' EXIT
curl -fsSL "${CDN}@${latest_tag}/cdn/overbug.global.js" -o "$tmp"

# --- 6. Verify the downloaded bundle's version ---------------------------------
dl_version="$(grep -oE '0\.[0-9]+\.[0-9]+' "$tmp" | head -1 || true)"
if [[ "$dl_version" != "$latest" ]]; then
  echo "error: downloaded bundle reports v$dl_version, expected v$latest" >&2
  exit 1
fi

# --- 7. Back up + replace -----------------------------------------------------
backup="${BUNDLE}.v${installed}.bak"
cp "$BUNDLE" "$backup"
mv "$tmp" "$BUNDLE"

echo "Overbug updated: v$installed -> v$latest"
echo "Backup kept at: $backup"