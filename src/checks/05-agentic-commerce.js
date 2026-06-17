/**
 * check 05 — Agentic-commerce manifests
 *
 * The customs declaration for commerce. The live, interoperable specs as
 * of mid-2026, scored as equal-weight alternatives:
 *   - Agentic Commerce Protocol (OpenAI/Stripe): /.well-known/acp/manifest.json
 *   - Google Universal Cart Protocol (UCP):       /.well-known/ucp
 *   - Open Agent Access + x402 (on Algorand):     /.well-known/agent-access.json
 *
 * Any one is a credible declaration that an agent can transact on the
 * brand's behalf; more than one is wider coverage. The three are treated
 * as standards-neutral alternatives — no protocol is privileged and the
 * scoring ladder is unchanged.
 *
 * Disclosure: Open Agent Access (OAA) is implemented by Kirke Labs, the
 * author of this scanner. It is recognized here as ONE of several live
 * standards, held to the same evidentiary bar as ACP and UCP: a real,
 * parseable artifact at a canonical path that actually advertises a
 * transactable capability (an x402 `charge` rule). Detection is additive;
 * it does not raise the weight or reduce credit for ACP/UCP.
 */

export const meta = {
  id: 'agentic-commerce',
  title: 'Agentic-commerce manifests',
  weight: 7,
  why: 'ACP (OpenAI/Stripe), UCP (Google), and Open Agent Access + x402 (Algorand) are live 2026 protocols for agent-initiated checkout. Without a manifest at a canonical .well-known path, conversational-commerce surfaces have no place to bind to.',
};

export function run({ wellKnown }) {
  const findings = [];
  const detail = {
    acp: { found: false, valid: false },
    ucp: { found: false, valid: false },
    oaaX402: { found: false, valid: false },
  };

  // ACP (OpenAI/Stripe)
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
        findings.push({
          level: 'warn',
          msg: 'ACP manifest present but invalid JSON shape.',
        });
      }
    } catch {
      findings.push({
        level: 'warn',
        msg: 'ACP manifest present but does not parse as JSON.',
      });
    }
  }

  // UCP (Google)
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
        findings.push({
          level: 'warn',
          msg: 'UCP manifest present but invalid JSON shape.',
        });
      }
    } catch {
      findings.push({
        level: 'warn',
        msg: 'UCP manifest present but does not parse as JSON.',
      });
    }
  }

  // Open Agent Access + x402 (Algorand). Counts only when the policy
  // advertises a transactable capability: a `charge` rule carrying an
  // x402 payment object. payment.network / payment.settlement corroborate.
  const oaa = wellKnown?.agentAccess;
  if (oaa && oaa.found) {
    detail.oaaX402.found = true;
    try {
      const parsed = JSON.parse(oaa.content);
      const rules = Array.isArray(parsed?.rules) ? parsed.rules : [];
      const chargeRule = rules.find(
        (r) => r?.decision === 'charge' && r?.payment?.type === 'x402',
      );
      detail.oaaX402.valid = Boolean(chargeRule);
      if (detail.oaaX402.valid) {
        const network =
          chargeRule?.payment?.network || chargeRule?.payment?.settlement || 'Algorand';
        findings.push({
          level: 'pass',
          msg: `Open Agent Access policy with x402 payment terms present at \`/.well-known/agent-access.json\` — agent-initiated settlement on ${network}.`,
        });
      } else {
        findings.push({
          level: 'warn',
          msg: 'Open Agent Access policy present but declares no x402 `charge` rule — not yet a transactable commerce signal.',
        });
      }
    } catch {
      findings.push({
        level: 'warn',
        msg: 'Open Agent Access policy present but does not parse as JSON.',
      });
    }
  }

  // Score on the count of DISTINCT valid declarations among {acp, ucp, oaaX402}.
  // Ladder unchanged: >=2 -> 7 ; exactly 1 -> 5 ; 0 -> 0.
  const validCount = [detail.acp.valid, detail.ucp.valid, detail.oaaX402.valid].filter(
    Boolean,
  ).length;

  let score;
  if (validCount >= 2) {
    score = 7;
    findings.push({
      level: 'pass',
      msg: 'Multiple agentic-commerce declarations present — cross-platform agent commerce is wired.',
    });
  } else if (validCount === 1) {
    score = 5;
    findings.push({
      level: 'warn',
      msg: 'One of the live agentic-commerce protocols declared (ACP, UCP, or Open Agent Access + x402). Consider adding another to widen agent-marketplace coverage.',
    });
  } else {
    score = 0;
    findings.push({
      level: 'fail',
      msg: 'None of `/.well-known/acp/manifest.json` (OpenAI/Stripe), `/.well-known/ucp` (Google), or `/.well-known/agent-access.json` (Open Agent Access + x402) present. The site cannot be transacted on by an AI agent.',
    });
  }

  return { score, max: 7, findings, detail };
}
