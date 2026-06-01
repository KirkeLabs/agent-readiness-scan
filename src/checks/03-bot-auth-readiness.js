/**
 * check 03 — Bot-Auth readiness
 *
 * Web Bot Auth (IETF draft-meunier-web-bot-auth-architecture) lets sites
 * cryptographically verify the identity of an incoming bot via signed
 * requests + a public-key directory at /.well-known/http-message-
 * signatures-directory. As of mid-2026 it is rising — Cloudflare,
 * Google-Agent and AWS WAF are actively implementing.
 *
 * This check is forward-looking. A 0 today does not condemn a site;
 * but a non-zero is a credible "we're treating bots as identified
 * visitors" signal worth surfacing.
 */

export const meta = {
  id: 'bot-auth-readiness',
  title: 'Bot-Auth readiness',
  weight: 5,
  why: 'Cryptographic crawler-identity verification (Web Bot Auth, RFC 9421 HTTP Message Signatures) is the durable successor to user-agent strings. A published key directory means the site is ready to distinguish a verified Google-Agent from a random scraper.',
};

export function run({ wellKnown }) {
  const findings = [];
  const dir = wellKnown?.botAuthDirectory;

  if (!dir || !dir.found) {
    findings.push({
      level: 'fail',
      msg: 'No `/.well-known/http-message-signatures-directory` found. The site cannot cryptographically distinguish verified AI agents from impostors. (Forward-looking — not yet universal, but increasingly relied on.)',
    });
    return { score: 0, max: 5, findings, detail: { found: false } };
  }

  // Try to parse as JWK or JWKS.
  let valid = false;
  let keyCount = 0;
  try {
    const parsed = JSON.parse(dir.content);
    if (Array.isArray(parsed.keys)) {
      keyCount = parsed.keys.length;
      valid = parsed.keys.every((k) => k && typeof k.kty === 'string');
    } else if (parsed && typeof parsed.kty === 'string') {
      keyCount = 1;
      valid = true;
    }
  } catch {
    valid = false;
  }

  if (!valid) {
    findings.push({
      level: 'warn',
      msg: 'Key directory present but does not parse as a valid JWK / JWKS document. A bot-auth verifier would reject it.',
    });
    return { score: 2, max: 5, findings, detail: { found: true, valid: false } };
  }

  findings.push({
    level: 'pass',
    msg: `Web Bot Auth key directory present with ${keyCount} key(s). Bots can be cryptographically verified before content is served.`,
  });
  return { score: 5, max: 5, findings, detail: { found: true, valid: true, keyCount } };
}
