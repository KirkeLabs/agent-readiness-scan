/**
 * Offline unit tests for the agent-readiness scoring engine.
 * Runs each check against in-memory fixtures so the engine is
 * verifiable without network access.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from 'cheerio';

import * as perBotPolicy from '../src/checks/01-per-bot-policy.js';
import * as declaredUse from '../src/checks/02-declared-use-signals.js';
import * as botAuth from '../src/checks/03-bot-auth-readiness.js';
import * as mcpExposure from '../src/checks/04-mcp-exposure.js';
import * as agenticCommerce from '../src/checks/05-agentic-commerce.js';
import * as productOffer from '../src/checks/06-product-offer.js';
import * as identity from '../src/checks/07-identity-corroboration.js';
import * as sourceRegulatory from '../src/checks/08-source-regulatory.js';
import { generateCustomsDeclaration } from '../src/generators.js';
import { grade } from '../src/index.js';

// ---------- Fixtures ----------

const ROBOTS_GOOD = `# Customs declaration
User-agent: *
Allow: /

User-agent: GPTBot
Disallow: /

User-agent: ClaudeBot
Disallow: /

User-agent: Google-Extended
Disallow: /

User-agent: anthropic-ai
Disallow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: Claude-Web
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Claude-User
Allow: /

Content-Signal: search=yes, ai-input=yes, ai-train=no
Sitemap: https://example.com/sitemap.xml
`;

const ROBOTS_BAD = `User-agent: *
Allow: /
`;

const HTML_GOOD = `<!DOCTYPE html><html lang="en"><head>
<title>Example Corp — Trusted by 50,000 customers</title>
<meta name="description" content="Example Corp builds verifiable commerce on Algorand.">
<meta name="robots" content="noai">
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "name": "Example Corp",
      "url": "https://example.com",
      "sameAs": [
        "https://www.wikidata.org/wiki/Q42",
        "https://www.crunchbase.com/organization/example",
        "https://find-and-update.company-information.service.gov.uk/company/12345678",
        "https://www.linkedin.com/company/example",
        "https://github.com/example"
      ],
      "dateModified": "2026-05-01"
    },
    {
      "@type": "Product",
      "name": "Widget",
      "offers": {
        "@type": "Offer",
        "price": "9.99",
        "priceCurrency": "USD",
        "availability": "https://schema.org/InStock",
        "priceValidUntil": "2027-01-01",
        "shippingDetails": { "@type": "OfferShippingDetails" },
        "acceptedPaymentMethod": "http://purl.org/goodrelations/v1#ByBankTransferInAdvance",
        "hasMerchantReturnPolicy": { "@type": "MerchantReturnPolicy" }
      },
      "aggregateRating": { "@type": "AggregateRating", "ratingValue": 4.7, "reviewCount": 312 }
    }
  ]
}
</script>
</head><body>
<h1>Example Corp</h1>
<p>Some content.</p>
<a href="/terms">Terms</a>
<a href="/privacy">Privacy</a>
<a href="mailto:hello@example.com">Contact</a>
</body></html>`;

const HTML_BAD = `<!DOCTYPE html><html><head><title>App</title></head>
<body><div id="root"></div><script src="/bundle.js"></script></body></html>`;

const wellKnownGood = {
  securityTxt: {
    found: true,
    content: 'Contact: mailto:s@example.com\nExpires: 2027-01-01T00:00:00Z\n',
  },
  mcpServerCard: {
    found: true,
    content: JSON.stringify({
      name: 'example-mcp',
      tools: [{ name: 'search', description: 'search' }],
    }),
  },
  acpManifest: {
    found: true,
    content: JSON.stringify({ version: '2026-04-17', merchant: {} }),
  },
  ucp: { found: true, content: JSON.stringify({ version: '2026-05', shopping: {} }) },
  botAuthDirectory: {
    found: true,
    content: JSON.stringify({ keys: [{ kty: 'OKP', alg: 'Ed25519', x: 'abc' }] }),
  },
  oauthProtectedResource: {
    found: true,
    content: JSON.stringify({
      resource: 'https://example.com',
      authorization_servers: ['https://auth.example.com'],
    }),
  },
  oauthAuthorizationServer: {
    found: true,
    content: JSON.stringify({
      issuer: 'https://auth.example.com',
      code_challenge_methods_supported: ['S256'],
    }),
  },
};

const wellKnownBad = {
  securityTxt: { found: false, content: '' },
  mcpServerCard: { found: false, content: '' },
  acpManifest: { found: false, content: '' },
  ucp: { found: false, content: '' },
  botAuthDirectory: { found: false, content: '' },
  oauthProtectedResource: { found: false, content: '' },
  oauthAuthorizationServer: { found: false, content: '' },
};

// ---------- OAA / x402 fixtures (standards-neutral additions) ----------

// A "default-all-absent" well-known map, overlaid per test. Keeps the OAA
// regression fixtures from accidentally inheriting unrelated signals.
const wk = (over = {}) => ({
  securityTxt: { found: false, content: '' },
  mcpServerCard: { found: false, content: '' },
  acpManifest: { found: false, content: '' },
  ucp: { found: false, content: '' },
  agentAccess: { found: false, content: '' },
  botAuthDirectory: { found: false, content: '' },
  oauthProtectedResource: { found: false, content: '' },
  oauthAuthorizationServer: { found: false, content: '' },
  ...over,
});

// OAA policy that both transacts (x402 charge) AND enforces per-call gating.
const OAA_ENFORCED = JSON.stringify({
  version: '0.1',
  defaults: { requireAgentIdentity: true, decision: 'allow' },
  rules: [
    { match: { purpose: 'ai-train' }, decision: 'deny' },
    {
      match: { tool: 'buy' },
      decision: 'charge',
      payment: { type: 'x402', network: 'algorand', settlement: 'USDC' },
    },
  ],
});

// MCP server card declaring an Open Agent Access authorization model.
const MCP_CARD_OAA = JSON.stringify({
  name: 'example-mcp',
  tools: [{ name: 'buy', description: 'purchase' }],
  authorization: {
    model: 'open-agent-access',
    policy: 'https://example.com/.well-known/agent-access.json',
  },
});

const MCP_CARD_PLAIN = JSON.stringify({
  name: 'example-mcp',
  tools: [{ name: 'search', description: 'search' }],
});

const ACP_VALID = JSON.stringify({ version: '2026-04-17', merchant: {} });
const UCP_VALID = JSON.stringify({ version: '2026-05', shopping: {} });
const OAUTH_PR = JSON.stringify({
  resource: 'https://example.com',
  authorization_servers: ['https://auth.example.com'],
});
const OAUTH_AS = JSON.stringify({
  issuer: 'https://auth.example.com',
  code_challenge_methods_supported: ['S256'],
});

const ctxGood = () => ({
  $: load(HTML_GOOD),
  html: HTML_GOOD,
  finalUrl: 'https://example.com/',
  headers: { 'x-robots-tag': 'noai' },
  robotsTxt: ROBOTS_GOOD,
  wellKnown: wellKnownGood,
});

const ctxBad = () => ({
  $: load(HTML_BAD),
  html: HTML_BAD,
  finalUrl: 'https://example.com/',
  headers: {},
  robotsTxt: ROBOTS_BAD,
  wellKnown: wellKnownBad,
});

// ---------- Tests ----------

test('per-bot-policy: comprehensive robots.txt scores high', () => {
  const r = perBotPolicy.run(ctxGood());
  assert.ok(r.score >= 8, `expected >=8, got ${r.score}`);
  assert.ok(r.detail.named.length >= 8);
});

test('per-bot-policy: no AI bot rules scores low', () => {
  const r = perBotPolicy.run(ctxBad());
  assert.ok(r.score <= 3, `expected <=3, got ${r.score}`);
});

test('per-bot-policy: missing robots.txt scores 0', () => {
  const r = perBotPolicy.run({ ...ctxBad(), robotsTxt: null });
  assert.equal(r.score, 0);
});

test('declared-use-signals: Content-Signal + noai meta scores high', () => {
  const r = declaredUse.run(ctxGood());
  assert.ok(r.score >= 5, `expected >=5, got ${r.score}`);
  assert.equal(r.detail.contentSignal.found, true);
});

test('declared-use-signals: nothing declared scores 0', () => {
  const r = declaredUse.run(ctxBad());
  assert.equal(r.score, 0);
});

test('bot-auth-readiness: valid key directory scores 5', () => {
  const r = botAuth.run(ctxGood());
  assert.equal(r.score, 5);
});

test('bot-auth-readiness: no directory scores 0', () => {
  const r = botAuth.run(ctxBad());
  assert.equal(r.score, 0);
});

test('mcp-exposure: valid card + OAuth + PKCE scores 7', () => {
  const r = mcpExposure.run(ctxGood());
  assert.equal(r.score, 7);
});

test('mcp-exposure: no card scores 0', () => {
  const r = mcpExposure.run(ctxBad());
  assert.equal(r.score, 0);
});

// --- OAA-guard as a standards-neutral alternative scoped-auth path ---

test('mcp-exposure: card + tools + OAA-guard with enforced policy scores 7', () => {
  const r = mcpExposure.run({
    wellKnown: wk({
      mcpServerCard: { found: true, content: MCP_CARD_OAA },
      agentAccess: { found: true, content: OAA_ENFORCED },
    }),
  });
  assert.equal(r.score, 7);
  assert.equal(r.detail.oaaGuard.model, true);
  assert.equal(r.detail.oaaGuard.enforced, true);
});

test('mcp-exposure: card + tools + OAA model only (no enforced policy) scores 6', () => {
  const r = mcpExposure.run({
    wellKnown: wk({ mcpServerCard: { found: true, content: MCP_CARD_OAA } }),
  });
  assert.equal(r.score, 6);
  assert.equal(r.detail.oaaGuard.model, true);
  assert.equal(r.detail.oaaGuard.enforced, false);
});

test('mcp-exposure: card + tools alone scores 4', () => {
  const r = mcpExposure.run({
    wellKnown: wk({ mcpServerCard: { found: true, content: MCP_CARD_PLAIN } }),
  });
  assert.equal(r.score, 4);
});

test('mcp-exposure: card + tools + OAuth + PKCE unchanged scores 7 (regression)', () => {
  const r = mcpExposure.run({
    wellKnown: wk({
      mcpServerCard: { found: true, content: MCP_CARD_PLAIN },
      oauthProtectedResource: { found: true, content: OAUTH_PR },
      oauthAuthorizationServer: { found: true, content: OAUTH_AS },
    }),
  });
  assert.equal(r.score, 7);
  assert.equal(r.detail.oaaGuard.model, false);
});

test('mcp-exposure: card + tools + OAuth (no PKCE) unchanged scores 6 (regression)', () => {
  const r = mcpExposure.run({
    wellKnown: wk({
      mcpServerCard: { found: true, content: MCP_CARD_PLAIN },
      oauthProtectedResource: { found: true, content: OAUTH_PR },
    }),
  });
  assert.equal(r.score, 6);
});

test('agentic-commerce: both ACP and UCP scores 7', () => {
  const r = agenticCommerce.run(ctxGood());
  assert.equal(r.score, 7);
});

test('agentic-commerce: neither manifest scores 0', () => {
  const r = agenticCommerce.run(ctxBad());
  assert.equal(r.score, 0);
});

// --- OAA-x402 as a third standards-neutral commerce declaration ---

test('agentic-commerce: OAA-x402 only scores 5', () => {
  const r = agenticCommerce.run({
    wellKnown: wk({ agentAccess: { found: true, content: OAA_ENFORCED } }),
  });
  assert.equal(r.score, 5);
  assert.equal(r.detail.oaaX402.valid, true);
});

test('agentic-commerce: OAA-x402 + UCP scores 7', () => {
  const r = agenticCommerce.run({
    wellKnown: wk({
      ucp: { found: true, content: UCP_VALID },
      agentAccess: { found: true, content: OAA_ENFORCED },
    }),
  });
  assert.equal(r.score, 7);
});

test('agentic-commerce: ACP-only unchanged scores 5 (regression)', () => {
  const r = agenticCommerce.run({
    wellKnown: wk({ acpManifest: { found: true, content: ACP_VALID } }),
  });
  assert.equal(r.score, 5);
  assert.equal(r.detail.oaaX402.valid, false);
});

test('agentic-commerce: OAA policy without an x402 charge rule does not count', () => {
  const noCharge = JSON.stringify({
    version: '0.1',
    rules: [{ match: { purpose: 'read' }, decision: 'allow' }],
  });
  const r = agenticCommerce.run({
    wellKnown: wk({ agentAccess: { found: true, content: noCharge } }),
  });
  assert.equal(r.score, 0);
  assert.equal(r.detail.oaaX402.found, true);
  assert.equal(r.detail.oaaX402.valid, false);
});

test('agentic-commerce: malformed OAA policy warns, does not throw', () => {
  const r = agenticCommerce.run({
    wellKnown: wk({ agentAccess: { found: true, content: '{not json' } }),
  });
  assert.equal(r.score, 0);
  assert.ok(r.findings.some((f) => f.level === 'warn'));
});

test('product-offer: full Offer + Product scores >=6', () => {
  const r = productOffer.run(ctxGood());
  assert.ok(r.score >= 6, `expected >=6, got ${r.score}`);
});

test('product-offer: no Product schema scores neutral (N/A = 4)', () => {
  const r = productOffer.run(ctxBad());
  assert.equal(r.score, 4);
});

test('identity-corroboration: ≥3 registry-grade sources scores 8', () => {
  const r = identity.run(ctxGood());
  assert.equal(r.score, 8);
  assert.ok(r.detail.registry.includes('Wikidata'));
});

test('identity-corroboration: no sameAs scores 0', () => {
  const r = identity.run(ctxBad());
  assert.equal(r.score, 0);
});

test('source-regulatory: dates + terms + privacy + contact + security.txt scores 5', () => {
  const r = sourceRegulatory.run(ctxGood());
  assert.equal(r.score, 5);
});

test('source-regulatory: nothing scores 0', () => {
  const r = sourceRegulatory.run(ctxBad());
  assert.equal(r.score, 0);
});

test('generators: customs declaration produces all 5 files', () => {
  const out = generateCustomsDeclaration(ctxGood());
  assert.ok(out['robots.txt'].includes('GPTBot'));
  assert.ok(out['.well-known/security.txt'].includes('Contact:'));
  const card = JSON.parse(out['.well-known/mcp/server-card.json']);
  assert.equal(typeof card.name, 'string');
  const acp = JSON.parse(out['.well-known/acp/manifest.json']);
  assert.equal(typeof acp.version, 'string');
  // OAA scaffold present, and the server card points at it.
  assert.equal(card.authorization.model, 'open-agent-access');
  assert.equal(typeof card.authorization.policy, 'string');
  const oaa = JSON.parse(out['.well-known/agent-access.json']);
  assert.equal(oaa.defaults.requireAgentIdentity, true);
  assert.ok(oaa.rules.some((r) => r.decision === 'charge' && r.payment.type === 'x402'));
});

// The generated scaffold must itself satisfy the checks it teaches.
test('generators: emitted OAA scaffold validates in checks 04 + 05', () => {
  const out = generateCustomsDeclaration(ctxGood());
  const wellKnown = wk({
    mcpServerCard: { found: true, content: out['.well-known/mcp/server-card.json'] },
    agentAccess: { found: true, content: out['.well-known/agent-access.json'] },
  });
  assert.equal(agenticCommerce.run({ wellKnown }).detail.oaaX402.valid, true);
  const mcp = mcpExposure.run({ wellKnown });
  assert.equal(mcp.detail.oaaGuard.model, true);
  assert.equal(mcp.detail.oaaGuard.enforced, true);
});

test('grade thresholds', () => {
  assert.equal(grade(95), 'A');
  assert.equal(grade(82), 'B');
  assert.equal(grade(70), 'C');
  assert.equal(grade(55), 'D');
  assert.equal(grade(20), 'F');
});
