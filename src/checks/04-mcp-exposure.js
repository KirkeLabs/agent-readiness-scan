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
 *
 * Scoped auth is scored standards-neutrally: a card can declare its
 * trust boundary via EITHER OAuth-protected-resource (+PKCE) OR an Open
 * Agent Access policy guard (+enforced policy). The two paths are
 * mutually-reinforcing but capped — neither is privileged and the OAA
 * path cannot push the dimension above the same ceiling OAuth reaches.
 *
 * Disclosure: Open Agent Access (OAA) is implemented by Kirke Labs, the
 * author of this scanner. It is recognized here as one of several live
 * scoped-auth postures, held to the same evidentiary bar as OAuth: a
 * real, parseable artifact (an `authorization.model` declaration, plus a
 * policy that genuinely requires an agent passport and gates calls).
 */

export const meta = {
  id: 'mcp-exposure',
  title: 'MCP exposure',
  weight: 7,
  why: 'Model Context Protocol is how a brand publishes the tools an AI agent can call on its behalf. Without a public server card, agents have nothing to invoke — the brand is read-only to the AI economy.',
};

export function run({ wellKnown }) {
  const findings = [];
  const detail = {
    card: { found: false, valid: false },
    oauth: { found: false, pkce: false },
    oaaGuard: { model: false, enforced: false },
  };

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

  // --- Scoped-auth posture: OAuth path OR Open Agent Access path. ---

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
  }

  // Open Agent Access guard: per-tool authorization via a published policy.
  // Functionally parallel to OAuth-protected-resource as a trust boundary.
  const authz = parsed.authorization;
  const hasOaaModel =
    authz?.model === 'open-agent-access' || typeof authz?.policy === 'string';
  if (hasOaaModel) {
    detail.oaaGuard.model = true;
    score += 2;
    findings.push({
      level: 'pass',
      msg: 'Server card declares an Open Agent Access authorization model (scoped per-tool policy) — a trust-boundary posture parallel to OAuth-protected-resource.',
    });
    // Confirm the referenced policy genuinely enforces per-call gating:
    // an agent passport is required AND at least one deny/charge decision.
    const oaa = wellKnown?.agentAccess;
    if (oaa && oaa.found) {
      try {
        const policy = JSON.parse(oaa.content);
        const rules = Array.isArray(policy?.rules) ? policy.rules : [];
        const gated = rules.some(
          (r) => r?.decision === 'deny' || r?.decision === 'charge',
        );
        if (policy?.defaults?.requireAgentIdentity === true && gated) {
          detail.oaaGuard.enforced = true;
          score += 1;
          findings.push({
            level: 'pass',
            msg: 'Referenced Open Agent Access policy enforces per-call gating (agent passport required + deny/charge decisioning).',
          });
        } else {
          findings.push({
            level: 'warn',
            msg: 'Open Agent Access policy present but does not enforce per-call gating (needs `defaults.requireAgentIdentity: true` and a deny/charge rule).',
          });
        }
      } catch {
        // ignore parse errors; partial credit already awarded for the declared model.
      }
    }
  }

  if (!detail.oauth.found && !detail.oaaGuard.model) {
    findings.push({
      level: 'warn',
      msg: 'No scoped-auth posture declared. Add `/.well-known/oauth-protected-resource` (OAuth, per NSA guidance) or an `authorization.model: "open-agent-access"` policy before tool-call forwarding.',
    });
  }

  return { score: Math.min(score, 7), max: 7, findings, detail };
}
