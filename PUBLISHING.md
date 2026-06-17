# Publishing

`@kirkelabs/agent-readiness-scan` is published to the public npm registry so
anyone can run it with `npx @kirkelabs/agent-readiness-scan <url>`.

## One-time setup

1. **npm account & org access** — you need an npm account that is a member of
   the [`@kirkelabs`](https://www.npmjs.com/org/kirkelabs) org with publish
   rights. Create the org/scope on npm if it does not exist yet.
2. **Automated publishing (recommended)** — add an `NPM_TOKEN` repository
   secret so CI can publish:
   - On npmjs.com: **Access Tokens → Generate New Token → Automation** (a
     Granular/Automation token bypasses the interactive 2FA prompt in CI).
   - On GitHub: **Settings → Secrets and variables → Actions → New repository
     secret**, name it `NPM_TOKEN`.

## Release flow (automated)

The package version lives in `package.json`. To ship a release:

```bash
# 1. Bump the version (creates a commit + matching git tag, e.g. v0.2.1)
npm version patch   # or: minor | major

# 2. Push the commit and the tag
git push origin main --follow-tags
```

Then on GitHub, **Releases → Draft a new release**, pick the tag you just
pushed, and **Publish release**. The
[`Publish to npm`](.github/workflows/publish.yml) workflow runs lint + tests
and publishes the package (with provenance) automatically.

## Manual publish (first release / fallback)

If you'd rather publish from your machine:

```bash
npm ci
npm login                         # authenticate (2FA prompt)
npm publish                       # access:public is set in package.json
```

`prepublishOnly` runs `lint` + `test` automatically before the upload, and
`publishConfig.access` is set to `public`, so no extra flags are needed.

> Note: provenance attestation only works from CI (the workflow passes
> `--provenance`). Don't add `--provenance` to a manual local publish — npm
> rejects it outside a supported CI/OIDC environment.

## Verify

```bash
npm view @kirkelabs/agent-readiness-scan version
npx @kirkelabs/agent-readiness-scan https://example.com
```

## Notes

- The published tarball contains only `bin/`, `src/`, `LICENSE`, `README.md`,
  `CHANGELOG.md`, `AUTHORS`, and `CITATION.cff` (see the `files` field in
  `package.json`). Check with `npm pack --dry-run` before releasing.
- Versioning follows [SemVer](https://semver.org/). The package is `0.x` while
  the scored standards are still emerging — minor bumps may change scoring.
