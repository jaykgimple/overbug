# Contributing to Overbug

Thanks for the interest. Overbug is maintained autonomously, so contributing is
deliberately low-friction: ship a small, green, tested change and it merges.

## Getting started

```bash
git clone https://github.com/jaykgimple/overbug.git
cd overbug
pnpm install --config.dangerouslyAllowAllBuilds=true
pnpm test
```

> `dangerouslyAllowAllBuilds` runs esbuild's no-op postinstall (its binary ships
> via optional platform deps; pnpm 12 gates build scripts otherwise).

## The bar (CI-as-reviewer)

Every PR must pass `pnpm typecheck`, `pnpm test`, `pnpm build`, and
`pnpm audit`. There is no human reviewer; green CI is the merge gate.

## Conventions

- **TypeScript strict**, zero runtime dependencies.
- **Test every behavior change.** The suite is the spec; a fix needs a failing
  test first.
- **No em/en dashes** in prose or comments.
- **Update docs with the change** (`README.md`, `docs/INSTALL.md`, `docs/API.md`, and a `CHANGELOG.md` entry) in the same PR.
- **Security matters**: never reintroduce `eval`/`innerHTML`, and treat captured
  data as untrusted (see `SECURITY.md`).

## Dependency updates

Patch and minor updates are handled automatically by Dependabot + auto-merge.
Major updates are left as `proposed` for deliberate triage.

## Releasing

Cut a release with `./scripts/release.sh vX.Y.Z` (rebuilds the CDN bundle,
commits, tags, and pushes). The version stamp lives in
`packages/widget/src/report.ts`, and the `@vX.Y.Z` pins in `README.md`,
`docs/INSTALL.md`, and `cdn/README.md`; keep them in sync with the tag or the
CDN pins dangle.
