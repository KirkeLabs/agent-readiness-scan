/**
 * check 05 — Agentic-commerce manifests
 *
 * The customs declaration for commerce. The two live specs as of mid-2026:
 *   - Agentic Commerce Protocol (OpenAI/Stripe): /.well-known/acp/manifest.json
 *   - Google Universal Cart Protocol (UCP):       /.well-known/ucp
 *
 * Either one is a credible declaration that an agent can transact on
 * the brand's behalf. Both is full coverage.
 */

export const meta = {
  id: 'agentic-commerce',
  title: 'Agentic-commerce manifests',
  weight: 7,
  why: 'ACP (OpenAI/Stripe) and UCP (Google) are the two live 2026 protocols for agent-initiated checkout. Without a manifest at the canonical .well-known path, conversational-commerce surfaces have no place to bind to.',
};

export function run({ wellKnown }) {
  const findings = [];
  const detail = { acp: { found: false, valid: false }, ucp: { found: false, valid: false } };

  // ACP
  const acp = wellKnown?.acpManifest;
  if (acp && acp.found) {
    detail.acp.found = true;
    try {
      const parsed = JSON.parse(acp.content);
      detail.acp.valid = typeof parsed === 'object' && parsed !== null;
      if (detail.acp.valid) {
        findings.push({
          level: 'pass',
          msg: `Agentic Commerce Protocol manifest present at \`/.well-known/acp/manifest.json\`${parsed.version ? ` (version \`${parsed.version}\`)` : ''}.`,
        });
      } else {
        findings.push({ level: 'warn', msg: 'ACP manifest present but invalid JSON shape.' });
      }
    } catch {
      findings.push({ level: 'warn', msg: 'ACP manifest present but does not parse as JSON.' });
    }
  }

  // UCP
  const ucp = wellKnown?.ucp;
  if (ucp && ucp.found) {
    detail.ucp.found = true;
    try {
      const parsed = JSON.parse(ucp.content);
      detail.ucp.valid = typeof parsed === 'object' && parsed !== null;
      if (detail.ucp.valid) {
        findings.push({
          level: 'pass',
          msg: `Google Universal Cart manifest present at \`/.well-known/ucp\`${parsed.version ? ` (version \`${parsed.version}\`)` : ''}.`,
        });
      } else {
        findings.push({ level: 'warn', msg: 'UCP manifest present but invalid JSON shape.' });
      }
    } catch {
      findings.push({ level: 'warn', msg: 'UCP manifest present but does not parse as JSON.' });
    }
  }

  let score;
  if (detail.acp.valid && detail.ucp.valid) {
    score = 7;
    findings.push({
      level: 'pass',
      msg: 'Both ACP and UCP manifests declared. Cross-platform agent commerce is wired.',
    });
  } else if (detail.acp.valid || detail.ucp.valid) {
    score = 5;
    findings.push({
      level: 'warn',
      msg: 'One of the two live agentic-commerce protocols declared. Consider adding the other to widen agent-marketplace coverage.',
    });
  } else {
    score = 0;
    findings.push({
      level: 'fail',
      msg: 'Neither `/.well-known/acp/manifest.json` (OpenAI/Stripe) nor `/.well-known/ucp` (Google) present. The site cannot be transacted on by an AI agent.',
    });
  }

  return { score, max: 7, findings, detail };
}
