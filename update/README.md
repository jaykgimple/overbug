# Overbug update helper

This directory is the **entire** update path for a self-hosted Overbug install.
It is optional and completely separate from the widget and the server: nothing
in `packages/` depends on it, and deleting this directory removes the update
capability without affecting Overbug in any way.

## What it does

`update.sh` updates a self-hosted widget bundle (`overbug.global.js`) to the
latest release:

1. Detects the installed version from the version stamp in the bundle.
2. Resolves the latest Overbug release tag from GitHub.
3. If a newer version exists, downloads the bundle from jsDelivr, verifies its
   version, and replaces the installed file, keeping a `.bak` of the old one.

## Usage

```bash
./update.sh <path-to-installed-overbug.global.js>
```

Example:

```bash
./update.sh /srv/myapp/public/overbug.global.js
```

Requirements: `bash`, `curl`, `git`, and network access to `github.com` and
`cdn.jsdelivr.net`.

## Removing the update capability

An org that does not want the update path can remove it entirely:

```bash
rm -rf update/
```

That is the whole removal. The widget and server are unaffected. The only trace
left in a running install is the `Overbug.version` string, which is a plain
version stamp (used for support and debugging), not an update mechanism: it
does not fetch, write, or phone home.

## Notes

- The script updates the **widget bundle** only. The server (`@overbug/server`)
  is a separate Node process updated by pulling the repo or re-downloading the
  server package; see `docs/INSTALL.md`.
- The script is read-only until the final replace step, and it always keeps a
  `.bak` of the previous bundle before overwriting.