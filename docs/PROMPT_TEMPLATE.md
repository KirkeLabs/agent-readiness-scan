# Claude Code Prompt Template — Fix Your Customs-House Posture (Step 2 of the Fix Workflow)

A copy-pasteable prompt that walks Claude Code through declaring the customs-house posture `@kirkelabs/agent-readiness-scan` grades on. Fill in the placeholders, paste into a Claude Code session in your site's source repo, and let Claude ship the declarations.

> **Recommended first step: run the recon prompt.** [docs/RECON_PROMPT.md](./RECON_PROMPT.md) is a read-only reconnaissance prompt that greps your codebase and returns a structured report of your framework, existing manifests, identity URLs, and routes. The fix prompt is dramatically better when grounded in real codebase facts.

## How to use this template

1. **Audit first.** Run `npx @kirkelabs/agent-readiness-scan https://your-site.com`. Note the score and worst-scoring dimensions.
2. **(Recommended) Run the recon prompt** in [docs/RECON_PROMPT.md](./RECON_PROMPT.md). Use its report to fill in the placeholders.
3. **Search-and-replace** every `{{PLACEHOLDER}}` in the prompt below.
4. **Paste** into a *new* Claude Code session inside your site's source repo.
5. Claude identifies your framework, ships the declarations, runs verification.
6. **Deploy.** Re-run the scanner against the deployed URL.

## Placeholders — fill these in before pasting

| Token | What to put | Example |
|---|---|---|
| `{{SITE_URL}}` | Canonical URL with scheme | `https://www.example.com` |
| `{{ORG_NAME}}` | Brand/company name | `Example Inc.` |
| `{{ORG_DESCRIPTION}}` | One-sentence description | `Verifiable commerce on Algorand.` |
| `{{SECURITY_EMAIL}}` | Security contact | `security@example.com` |
| `{{WIKIDATA_QID_OR_TODO}}` | Wikidata Q-number URL, or `TODO` | `https://www.wikidata.org/wiki/Q42` |
| `{{LINKEDIN_COMPANY_OR_TODO}}` | LinkedIn company page, or `TODO` | `https://www.linkedin.com/company/example` |
| `{{GITHUB_ORG_OR_TODO}}` | GitHub org URL, or `TODO` | `https://github.com/example` |
| `{{IS_COMMERCE_SITE}}` | `yes` / `no` | `yes` |

## The prompt — copy this whole block

````markdown
# Task: Declare your customs-house posture for {{SITE_URL}}

A scan with `@kirkelabs/agent-readiness-scan` graded this site poorly on its customs-house posture for AI agents. Your job is to ship the missing declarations across 8 dimensions: per-bot crawler policy, declared use-policy signals, Web Bot Auth, MCP exposure, agentic-commerce manifests, agent-actionable Product/Offer, brand identity corroboration, and source/regulatory transparency.

Lift the homepage to **≥80 (grade B)**. Do not break existing routes. Do not invent identity URLs.

## Canonical identities

- **{{ORG_NAME}}** — Organization, {{SITE_URL}}
- LinkedIn: {{LINKEDIN_COMPANY_OR_TODO}}
- Wikidata: {{WIKIDATA_QID_OR_TODO}}
- GitHub: {{GITHUB_ORG_OR_TODO}}

Any URL above set to `TODO` is **genuinely missing** — leave it as a literal `TODO:` string in your JSON-LD output; do not invent URLs.

## Required changes (priority order)

### 1. Author a real robots.txt with per-AI-bot rules
Replace whatever currently lives at `/robots.txt` with explicit rules for the major AI bots, divided by category:

- **Training bots** (decide allow/disallow per your IP posture): `GPTBot`, `ClaudeBot`, `Google-Extended`, `anthropic-ai`, `CCBot`, `Bytespider`, `Amazonbot`, `Applebot-Extended`, `meta-externalagent`
- **Grounding bots** (typically allow — these fuel cited mentions in AI search): `OAI-SearchBot`, `PerplexityBot`, `Claude-Web`
- **User-directed bots** (typically allow — fetched on behalf of a user): `ChatGPT-User`, `Claude-User`

Also include a Cloudflare Content Signals line: `Content-Signal: search=yes, ai-input=yes, ai-train=no` (adjust to match your policy).

The scanner's output directory includes a drop-in `customs-declaration/robots.txt` template — start from that, edit per your posture, deploy to your site root (and ensure your host doesn't catch-all-rewrite `/robots.txt` to your SPA index).

### 2. Add `noai` / `noimageai` meta tag if your policy disallows training
If you're declining AI-training use, add to the served HTML `<head>`:
```html
<meta name="robots" content="noai, noimageai">
```
And optionally an `X-Robots-Tag: noai` HTTP response header.

### 3. Publish .well-known/security.txt (RFC 9116)
Write `public/.well-known/security.txt`:
```
Contact: mailto:{{SECURITY_EMAIL}}
Expires: 2027-06-01T00:00:00Z
Preferred-Languages: en
```
Ensure your host serves it as `text/plain` and that the SPA fallback doesn't catch it.

### 4. Publish a real MCP server card (if applicable)
If your product exposes any agent-callable tool, create `public/.well-known/mcp/server-card.json`:
```json
{
  "name": "{{ORG_NAME}}",
  "description": "{{ORG_DESCRIPTION}}",
  "version": "0.1.0",
  "url": "{{SITE_URL}}/mcp",
  "tools": [ ... ],
  "authentication": {
    "type": "oauth2",
    "pkce": { "codeChallengeMethods": ["S256"] }
  }
}
```
If you have no MCP tools yet, skip this dimension; do not publish an empty card.

### 5. Publish ACP / UCP manifest (only if `{{IS_COMMERCE_SITE}} = yes`)
If this is a commerce site, create:
- `public/.well-known/acp/manifest.json` for OpenAI/Stripe Agentic Commerce Protocol, OR
- `public/.well-known/ucp` for Google Universal Cart, OR ideally both.

The scanner's `customs-declaration/.well-known/acp/manifest.json` is a starting scaffold. Both must include a real `version` field and at least one capability namespace.

If `{{IS_COMMERCE_SITE}} = no`, skip this dimension.

### 6. Lift Product/Offer JSON-LD (only if `{{IS_COMMERCE_SITE}} = yes`)
For every product page, the `<head>` JSON-LD `Offer` block must include:
- **Required**: `price`, `priceCurrency`, `availability` (use schema.org URLs like `https://schema.org/InStock`)
- **Strongly recommended for agentic checkout**: `priceValidUntil` (a future date), `shippingDetails`, `acceptedPaymentMethod`, `hasMerchantReturnPolicy`, `aggregateRating`

If a comparison agent can't see your `shippingDetails`, it can't include you in a shortlist.

### 7. Add the brand identity graph (Organization JSON-LD with sameAs)
In the site-wide `<head>` (or at least the homepage), embed:
```json
{
  "@context": "https://schema.org",
  "@type": "Organization",
  "name": "{{ORG_NAME}}",
  "url": "{{SITE_URL}}",
  "description": "{{ORG_DESCRIPTION}}",
  "sameAs": [
    "{{WIKIDATA_QID_OR_TODO}}",
    "{{LINKEDIN_COMPANY_OR_TODO}}",
    "{{GITHUB_ORG_OR_TODO}}"
  ]
}
```
Leave `TODO:` strings literal where you don't have a URL. Adding a Wikidata item (if missing) is the single highest-leverage identity move — it feeds Google Knowledge Panels and model entity resolution.

### 8. Add T&Cs, contact, privacy links + dateModified
- Visible `<a href="/terms">` and `<a href="/privacy">` in the footer.
- A mailto: or `/contact` link.
- A `dateModified` on Organization or Article JSON-LD so freshness is legible.

## Hard constraints

- **Do not invent identity URLs.** Leave `TODO:` strings; do not fabricate.
- **Do not break existing routes.** The customs declarations are additive.
- **Do not catch-all-rewrite static files to the SPA.** `/robots.txt`, `/.well-known/*` must serve as plain text/JSON, not your React index.html.
- **Do not introduce JS-rendered .well-known paths.** AI agents reading these standards do not run JavaScript.

## Verification

```
npx @kirkelabs/agent-readiness-scan {{SITE_URL}}
```

Homepage score ≥ 80. Then:

```
curl -I {{SITE_URL}}/.well-known/security.txt    # Content-Type: text/plain
curl    {{SITE_URL}}/.well-known/mcp/server-card.json | jq .    # valid JSON
curl    {{SITE_URL}}/robots.txt | grep -c "User-agent: GPTBot"   # >= 1
```

## Report back

When the scanner passes:
- New score, dimension-by-dimension delta.
- List of `TODO:` strings still in JSON-LD (Wikidata, Crunchbase, etc.) so the user can fill them.
- Anything not fixed and why.
````

## Adjusting for non-commerce sites

If `{{IS_COMMERCE_SITE}} = no`, the prompt's sections 5 and 6 (ACP/UCP manifests and Product/Offer fields) are not relevant. The scanner grades the Product/Offer dimension as not-applicable (neutral 4/7) when no Product schema is detected — no penalty. Just delete those two sections from the prompt before pasting.

## Adjusting for non-MCP sites

If your product genuinely exposes no agent-callable tools, delete section 4. The MCP-exposure dimension will score 0 — that's an honest signal, not a failure.
