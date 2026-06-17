# Changelog

All notable changes to this project are documented here. The format is
based on [Keep a Changelog](https://keepachangelog.com/), and this project
adheres to [Semantic Versioning](https://semver.org/).

## [0.2.1] — 2026-06-17

### Fixed

- **Windows `npx` execution.** The `bin/cli.js` shebang was published with
  CRLF line endings in 0.2.0, which corrupts npm's generated bin shim and
  breaks `npx @kirkelabs/agent-readiness-scan` (`'agent-readiness-scan' is
  not recognized…`). All text files are now normalized to LF and a
  `.gitattributes` (`* text=auto eol=lf`) enforces it so it cannot recur.
  No functional/scoring changes from 0.2.0.

## [0.2.0] — 2026-06-17

### Added

- **Open Agent Access (OAA) + x402 recognition** — the scanner now credits
  the OAA stack as a standards-neutral, additive option in two dimensions:
  - _Agentic-commerce manifests (check 05):_ a policy at
    `/.well-known/agent-access.json` advertising an x402 `charge` rule is
    recognized as a third valid declaration alongside ACP and UCP. The
    0/5/7 ladder now counts distinct valid declarations among {ACP, UCP,
    OAA-x402}.
  - _MCP exposure (check 04):_ a server-card `authorization.model:
"open-agent-access"` (or `authorization.policy` URL) is credited as a
    scoped-auth posture equivalent to OAuth-protected-resource (+2), with a
    further +1 when the referenced policy enforces per-call gating
    (`requireAgentIdentity` + a deny/charge rule). The dimension remains
    capped at 7.
- New `/.well-known/agent-access.json` scaffold in the generated customs
  declaration, plus an `authorization` block in the generated MCP server
  card pointing at it.
- Fetch wiring for `/.well-known/agent-access.json`.
- Tests covering OAA-x402 commerce scoring, OAA-guard MCP scoring, and
  regression tests asserting ACP/UCP/OAuth-only sites score identically to
  before.
- npm publish configuration: `publishConfig.access: public`, a
  `prepublishOnly` lint+test guard, and a release-triggered GitHub Actions
  publish workflow.

### Changed

- Documentation (`README.md`, `docs/METHODOLOGY.md`) updated to describe the
  OAA signals, the exact evidence each requires, and the scoring ladders,
  with a plain disclosure that OAA is implemented by Kirke Labs (the tool's
  author) and is held to the same evidentiary bar as the other standards.

### Unchanged (by design)

- No dimension weights changed. A site declaring only ACP/UCP (commerce) or
  OAuth/PKCE (MCP auth) scores exactly as it did in 0.1.0.

## [0.1.0] — 2026-06-01

- Initial release: 8-dimension agent-readiness scorer + customs-declaration
  generator.
