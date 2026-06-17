# Methodology

This document explains how `agent-readiness-scan` scores a site, what the weights are based on, and what the tool deliberately does **not** claim. The scoring is a set of documented judgement calls anchored in 2026 standards work. Disagree with a weight? Open an issue.

## The model of the problem

The 1 June 2026 Kirke Labs strategic paper argues the open web is being reclassified, not displaced. Pages, products, identities, and actions are becoming objects that must declare _what they are, who may fetch them, what uses are allowed, and which agent may act on the user's behalf_. The strategic unit shifts from "the page that ranks" to "the declared role an agent, source, or transaction is allowed to play in a mediated workflow."

This tool measures the customs-house posture for that shift across eight dimensions.

## The eight dimensions and their weights

| Dimension                      | Weight | Rationale                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------ | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Per-bot crawler policy         | 10     | The most consequential declaration. A `robots.txt` that names individual AI bots (training / grounding / user-directed) is bargaining; silence is default-permissive on every front.                                                                                                                                                                                     |
| Declared use-policy signals    | 7      | Cloudflare Content Signals (search / ai-input / ai-train), `noai` / `noimageai` meta tags, and `X-Robots-Tag` directives turn allow-or-disallow into _permitted-use declarations_.                                                                                                                                                                                       |
| Bot-Auth readiness             | 5      | Web Bot Auth (IETF `draft-meunier-web-bot-auth-architecture`, RFC 9421 message signatures) lets sites cryptographically verify crawler identity. Forward-looking; lower weight reflects mid-2026 adoption maturity.                                                                                                                                                      |
| MCP exposure                   | 7      | Model Context Protocol is the agent-tooling discovery layer. A public `/.well-known/mcp/server-card.json` is how brands publish what agents can do on their behalf. Scoped auth is credited via **either** OAuth-protected-resource metadata + PKCE (NSA May-2026 guidance) **or** an Open Agent Access policy guard — recognized as equivalent trust-boundary postures. |
| Agentic-commerce manifests     | 7      | OpenAI/Stripe's ACP, Google's UCP, and Open Agent Access + x402 (Algorand) are live agent-checkout declarations as of mid-2026. Any one is credible; more than one is wider coverage. The three are scored as standards-neutral alternatives.                                                                                                                            |
| Agent-actionable Product/Offer | 7      | Even with manifests, agents need per-product structured data. Required: price, priceCurrency, availability. Strongly recommended: priceValidUntil-future, shippingDetails, acceptedPaymentMethod, hasMerchantReturnPolicy, aggregateRating.                                                                                                                              |
| Brand identity corroboration   | 8      | The `sameAs` graph closes the entity loop. Registry-grade sources (Wikidata, Crunchbase, OpenCorporates, Companies House, SEC EDGAR, GLEIF) corroborate "a website" into "a known entity."                                                                                                                                                                               |
| Source provenance & regulatory | 5      | The customs-form data on every legitimate source: dateModified, security.txt, T&Cs, contact, privacy. DSA Art. 14 expects publicly-accessible T&Cs; absence reads as missing paperwork.                                                                                                                                                                                  |

Weights sum to 56. Final score is `Σ((dimensionScore / max) × weight) / 56 × 100`, graded **A ≥ 90, B ≥ 80, C ≥ 65, D ≥ 50, F < 50**. The CLI exits 0 if score ≥ 50, exit 3 if below — CI-gateable.

## Thresholds worth knowing

- **Per-bot policy:** 0-3 bots named explicitly = warn (thin coverage); 4-7 = pass; 8+ = full marks. A bonus point applies if rules span all three categories (training, grounding, user-directed); a penalty applies if only one category is covered.
- **Product/Offer:** if no `Product` JSON-LD is detected anywhere on the page, the dimension is **graded not-applicable** (neutral 4/7) — non-commerce sites are not penalised.
- **Identity:** registry-grade sources count toward full marks; social profiles (LinkedIn, GitHub) corroborate but do not substitute. Missing Wikidata is always called out — it is the upstream graph feeding Google Knowledge Panels and major-model entity resolution.
- **Bot-Auth:** speculative-but-rising bucket. A 0 today does not condemn a site; a non-zero is a credible early signal.
- **Agentic-commerce (0/5/7 ladder):** the dimension counts the number of _distinct valid declarations_ among {ACP, UCP, Open Agent Access + x402}. ≥2 → 7; exactly 1 → 5; 0 → 0. The ladder is unchanged from when only ACP/UCP were recognized — adding OAA is an additive third input, not a reweighting. An ACP-only or UCP-only site scores 5, exactly as before.
- **MCP scoped auth (+2 / +1 ladder):** a valid card with tools scores 4. A scoped-auth posture adds +2, reached via **either** `/.well-known/oauth-protected-resource` **or** a server-card `authorization.model: "open-agent-access"` (or `authorization.policy` URL). A further +1 is awarded for enforcement: PKCE (S256) on the OAuth path, or — on the OAA path — a referenced policy with `defaults.requireAgentIdentity: true` and at least one `deny`/`charge` rule. The two paths are mutually-reinforcing but the dimension is capped at 7, so neither path can exceed the ceiling the other reaches. An OAuth-only or OAuth+PKCE site scores exactly as before.

## Open Agent Access (OAA) + x402 — recognized signals

Two live 2026 mechanisms are scored here as standards-neutral alternatives alongside the protocols above:

- **OAA-x402 (commerce).** A policy at `/.well-known/agent-access.json` declaring x402 payment terms is a genuine agent-initiated-commerce declaration: an agent that calls a paid capability receives a `402 Payment Required` envelope and settles on-chain. **Evidence required:** the file parses as JSON **and** carries at least one rule with `decision: "charge"` whose `payment.type === "x402"` (`payment.network` / `payment.settlement` corroborate). A policy with no x402 `charge` rule does not count toward the commerce score.
- **OAA-guard (MCP scoped auth).** The OAA passport + policy-guard model — per-tool authorization via a published policy that requires an agent identity before a tool call — is a scoped trust-boundary posture functionally parallel to OAuth-protected-resource. **Evidence required:** the server card declares `authorization.model === "open-agent-access"` (or an `authorization.policy` URL) for the +2, and the referenced policy genuinely enforces gating (`defaults.requireAgentIdentity: true` plus a `deny`/`charge` rule) for the further +1.

**Disclosure of interest.** Open Agent Access is implemented by Kirke Labs, the author of this scanner. OAA is recognized as **one of several live standards**, never privileged: weights are unchanged, ACP/UCP/OAuth credit is undiminished, and OAA detection is held to the same evidentiary bar as the others — a real, parseable artifact at a canonical path that actually advertises the capability claimed. A site using only ACP/UCP/OAuth scores identically to before this signal was added (see the regression tests in `test/engine.test.js`).

## What this tool does NOT claim

- It does **not** guarantee AI-agent uptake, citation, or transaction. No tool can.
- It does **not** assess content quality — only the customs-house posture around the content.
- It does **not** execute JavaScript. If your `.well-known/*` paths are JS-rendered, this tool (and every AI agent that respects WBA/MCP/ACP today) will fail to see them.
- The weights are **informed by public 2026 standards work but are not derived from a controlled experiment.** They are defensible defaults, published here so they can be challenged.

## Evidence base

- IETF `draft-meunier-web-bot-auth-architecture` — Web Bot Auth via RFC 9421 HTTP Message Signatures.
- Cloudflare Content Signals Policy — https://contentsignals.org/.
- modelcontextprotocol.io — MCP v2.1+ specification.
- agenticcommerce.dev (OpenAI/Stripe) — ACP v2026-04-17+.
- developers.google.com/merchant/ucp — Google Universal Cart Protocol (May 2026+).
- Open Agent Access — `/.well-known/agent-access.json` policy + agent passport (Kirke Labs; see disclosure above).
- x402 — HTTP `402 Payment Required` settlement envelope, here on Algorand.
- NSA, "Security Design Considerations for AI-Driven Automation Leveraging the Model Context Protocol" (May 2026).
- Kirke Labs, _The Web Becomes a Customs House_ (1 June 2026).

## Changing the scoring

Every check is an isolated module in `src/checks/` exporting `meta` (id, title, weight, why) and `run(ctx)`. Fork, adjust a weight or threshold, and the change is transparent in your own report. PRs improving calibration — especially documented false positives or new standards coming online — are the most welcome kind.

---

Built by Soleman El Gelawi (CTO, Kirke Labs), with Steve Kirton — [www.kirkelabs.com](https://www.kirkelabs.com)
