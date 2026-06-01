/**
 * check 04 — MCP exposure
 *
 * Model Context Protocol (MCP, Anthropic) is the agent-tooling layer
 * for the customs-house era. A brand that exposes an MCP server card
 * at /.well-known/mcp/server-card.json is declaring "agents may act on
 * me with these scoped tools, behind this auth flow."
 *
 * NSA's May-2026 guidance recommends OAuth-protected-resource metadata
 * + PKCE/S256; we check for both as positive signals.
 */

export const meta = {
  id: 'mcp-exposure',
  title: 'MCP exposure',
  weight: 7,
  why: 'Model Context Protocol is how a brand publishes the tools an AI agent can call on its behalf. Without a public server card, agents have nothing to invoke — the brand is read-only to the AI economy.',
};

export function run({ wellKnown }) {
  const findings = [];
  const detail = { card: { found: false, valid: false }, oauth: { found: false, pkce: false } };

  const card = wellKnown?.mcpServerCard;
  if (!card || !card.found) {
    findings.push({
      level: 'fail',
      msg: 'No `/.well-known/mcp/server-card.json` found. The brand exposes no agent-callable tools. AI agents can read but cannot act.',
    });
    return { score: 0, max: 7, findings, detail };
  }

  detail.card.found = true;
  let parsed;
  try {
    parsed = JSON.parse(card.content);
    detail.card.valid = typeof parsed === 'object' && parsed !== null;
  } catch {
    parsed = null;
  }
  if (!detail.card.valid) {
    findings.push({
      level: 'warn',
      msg: 'MCP server card present but does not parse as JSON. Agents discovering this surface would skip it.',
    });
    return { score: 2, max: 7, findings, detail };
  }

  let score = 4;
  findings.push({
    level: 'pass',
    msg: `MCP server card present and valid${parsed.name ? ` (\`${parsed.name}\`)` : ''}. Agents can discover the tool surface.`,
  });
  if (Array.isArray(parsed.tools) && parsed.tools.length > 0) {
    findings.push({
      level: 'pass',
      msg: `${parsed.tools.length} tool(s) declared in the server card.`,
    });
  } else {
    findings.push({
      level: 'warn',
      msg: 'Server card declares no `tools[]`. The card exists but has no callable surface for agents.',
    });
    score = 3;
  }

  // OAuth-protected-resource metadata (per NSA May-2026 guidance).
  const oauth = wellKnown?.oauthProtectedResource;
  if (oauth && oauth.found) {
    detail.oauth.found = true;
    score += 2;
    findings.push({
      level: 'pass',
      msg: '`/.well-known/oauth-protected-resource` discoverable — meets NSA May-2026 trust-boundary recommendation.',
    });
    try {
      const meta = JSON.parse(oauth.content);
      const auth = wellKnown?.oauthAuthorizationServer;
      if (auth && auth.found) {
        const authMeta = JSON.parse(auth.content);
        const methods = authMeta.code_challenge_methods_supported || [];
        if (Array.isArray(methods) && methods.includes('S256')) {
          detail.oauth.pkce = true;
          score += 1;
          findings.push({
            level: 'pass',
            msg: 'OAuth authorization server declares PKCE (S256) — scoped auth posture as recommended.',
          });
        }
      }
      // Suppress unused-var lint for `meta` if minimal.
      void meta;
    } catch {
      // ignore parse errors; partial credit already awarded.
    }
  } else {
    findings.push({
      level: 'warn',
      msg: 'No `/.well-known/oauth-protected-resource` metadata. NSA guidance recommends scoped OAuth gating before tool-call forwarding.',
    });
  }

  return { score: Math.min(score, 7), max: 7, findings, detail };
}
