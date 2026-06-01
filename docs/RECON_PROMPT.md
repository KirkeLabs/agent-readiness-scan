# Claude Code Recon Prompt — Step 1 of the Customs-House Fix Workflow

A read-only reconnaissance prompt. Paste it into a Claude Code session inside the source repo of the site you just scanned. Claude greps the codebase and returns a structured 10-section report. You paste that report into [docs/PROMPT_TEMPLATE.md](./PROMPT_TEMPLATE.md) (or send it back to whichever conversation is drafting your fix prompt) — so the fix is grounded in real codebase facts instead of generic assumptions.

## Why a recon step at all?

The generic fix prompt works with placeholders you fill by hand. That's fine for tiny brochure sites. For non-trivial codebases — monorepo subdirs, existing `.well-known/*` files, hidden ACP scaffolding, identity URLs that already exist somewhere in env vars — guessing leads to wasted implementation time on the wrong assumptions.

The recon takes ~10 minutes of round-trip and gives the fix prompt concrete file paths, framework specifics, and a `NOT FOUND` for everything that genuinely doesn't exist. Use it for anything beyond a single static-HTML page.

## The prompt — copy this whole block

````markdown
# Task: Reconnaissance — gather context for an agent-readiness fix

This is a **read-only** discovery task. Do NOT change any code, do NOT create files, do NOT commit anything. Your job is to grep and read the codebase, then return a structured report.

The site this codebase deploys just scored poorly on `@kirkelabs/agent-readiness-scan` — the customs-house audit for AI agents. A follow-up session will draft a tailored fix prompt that adds the missing `robots.txt` posture, `.well-known/*` manifests, structured-data fields, and identity sameAs links. But the fix prompt needs concrete facts from THIS codebase to be useful.

## Output shape

Produce a single Markdown report with the ten sections below. For anything you genuinely can't find, write `NOT FOUND` — do not infer or invent.

```
## 1. Product description
One factual sentence describing what this site/product does. Sources: package.json, README, hero copy.

Source(s): [file paths or NOT FOUND]

## 2. Team / authorship / publisher
Who runs this? Sources: package.json author, README footer, About/Team page, CITATION.cff, LICENSE copyright. List people with LinkedIn / GitHub if present.

## 3. Tech stack & hosting
- Framework: [Next.js / Vite + React / Astro / etc.]
- Hosting: [Vercel / Netlify / Cloudflare Pages / self-hosted]
- SSR/SSG: [Yes already / Possible / No, would require migration]
- Monorepo? [Yes — frontend at <path>] or [No]

## 4. Existing robots.txt
Read whatever exists (root, public/, vercel.json rewrites). Per-AI-bot rules currently declared? Content-Signal? List every User-agent block currently in robots.txt.

## 5. Existing .well-known/* paths
Grep for `.well-known` references in the repo. Which paths are currently served? Specifically check for: `security.txt`, `mcp/server-card.json`, `acp/manifest.json`, `ucp`, `http-message-signatures-directory`, `oauth-protected-resource`, `oauth-authorization-server`.

## 6. Existing JSON-LD / schema.org
Grep for `application/ld+json`. Report every @type found and where (file path).

## 7. Product/Offer commerce status
Is this a commerce site? If yes: where does product data live (CMS, hardcoded constants, headless API)? Are Product/Offer JSON-LD blocks generated server-side? List the fields currently set per Offer.

## 8. Agent/MCP/ACP code references
Grep for: `mcp`, `acp`, `agentic-commerce`, `model-context-protocol`, `web-bot-auth`, `agenticcommerce`. Anything already partially wired? Any feature flags?

## 9. Identity URLs already in the codebase
Grep markdown / config / env example files for: `wikidata.org`, `crunchbase.com`, `opencorporates.com`, `find-and-update.company-information.service.gov.uk`, `sec.gov`, `gleif.org`, `linkedin.com`, `github.com/<org>`. Report each match with file path.

## 10. Regulatory artefacts
Existing `/terms`, `/privacy`, `/contact` pages or routes? `security.txt`? Any DSA-style transparency surfaces (T&Cs link, complaint contact, recommender disclosure)?

## Notes / things I noticed during recon
Anything else relevant to the fix prompt — e.g. "the entire site is one component", "there's a half-finished /agents directory", "testnet config exists for ACP". Optional but valuable.
```

## Hard constraints

- **Read-only.** No `Write`, no `Edit`, no `Bash` that modifies state. Reading, grepping, listing directories is fine.
- **Do not invent facts.** If a value isn't in the codebase, write `NOT FOUND`.
- **Stop after the report.** Do not propose fixes or edit code. The fix step is separate.
- **Quote sources.** For every non-obvious finding, name the file path. The report has to be verifiable by spot-check.

When the report is complete, paste it into whichever conversation is drafting the fix prompt.
````

## What to do with the report

Paste it back into the conversation that produced this recon prompt — or use it to fill in `docs/PROMPT_TEMPLATE.md` yourself. The tailored fix prompt will then reference your actual file paths, manifests, and identity URLs rather than generic placeholders, which is dramatically better for any codebase beyond a single HTML page.
