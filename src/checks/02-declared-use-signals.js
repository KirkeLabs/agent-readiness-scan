/**
 * check 02 — Declared use-policy signals
 *
 * Beyond robots.txt allow/disallow, has the site declared *why* — i.e.
 * which uses of the content are permitted? Cloudflare Content Signals
 * separates search / ai-input / ai-train. The noai and noimageai meta
 * tags / X-Robots-Tag headers signal the same intent at the page level.
 *
 * Default-permissive silence is the failure mode this check catches.
 */

export const meta = {
  id: 'declared-use-signals',
  title: 'Declared use-policy signals',
  weight: 7,
  why: 'Allow-or-disallow alone is binary. Real bargaining means saying which uses (search, ai-input, ai-train) you permit. Cloudflare Content Signals + noai meta tags + X-Robots-Tag turn silence into a declaration.',
};

export function run({ $, robotsTxt, headers }) {
  const findings = [];
  let score = 0;
  const detail = {
    contentSignal: { found: false, parts: [] },
    noaiMeta: false,
    noimageaiMeta: false,
    xRobotsTagNoai: false,
  };

  // 1. Cloudflare Content Signals in robots.txt
  if (robotsTxt) {
    const csMatch = /^\s*content-signal\s*:\s*(.+)$/im.exec(robotsTxt);
    if (csMatch) {
      detail.contentSignal.found = true;
      const parts = csMatch[1].split(',').map((p) => p.trim()).filter(Boolean);
      detail.contentSignal.parts = parts;
      score += 4;
      findings.push({
        level: 'pass',
        msg: `Cloudflare Content Signals present: \`${csMatch[1].trim()}\`. Permitted-use declaration is on the record.`,
      });
      const declares = ['search', 'ai-input', 'ai-train'].filter((k) =>
        parts.some((p) => p.startsWith(k + '=')),
      );
      if (declares.length === 3) {
        score += 1;
        findings.push({
          level: 'pass',
          msg: 'All three declarations present (search, ai-input, ai-train) — full triage.',
        });
      } else if (declares.length > 0) {
        findings.push({
          level: 'warn',
          msg: `Content-Signal declares ${declares.length} of 3 signals (${declares.join(', ')}). The unstated signals default to permissive.`,
        });
      }
    }
  }

  // 2. noai / noimageai meta tags
  const robotsMeta = ($('meta[name="robots"]').attr('content') || '').toLowerCase();
  if (/\bnoai\b/.test(robotsMeta)) {
    detail.noaiMeta = true;
    score += 1;
    findings.push({ level: 'pass', msg: '`<meta name="robots" content="…noai…">` present — page declares no-AI-training.' });
  }
  if (/\bnoimageai\b/.test(robotsMeta)) {
    detail.noimageaiMeta = true;
    score += 1;
    findings.push({ level: 'pass', msg: '`<meta name="robots" content="…noimageai…">` present.' });
  }

  // 3. X-Robots-Tag HTTP header
  const xrt = (headers?.['x-robots-tag'] || '').toLowerCase();
  if (/\bnoai\b/.test(xrt) || /\bnoimageai\b/.test(xrt)) {
    detail.xRobotsTagNoai = true;
    score += 1;
    findings.push({
      level: 'pass',
      msg: `\`X-Robots-Tag\` header carries noai/noimageai directive(s) (\`${xrt}\`).`,
    });
  }

  score = Math.min(score, 7);

  if (score === 0) {
    findings.push({
      level: 'fail',
      msg: 'No declared use-policy signals found. Add Cloudflare Content Signals to robots.txt, or `<meta name="robots" content="noai, noimageai">`, or an `X-Robots-Tag: noai` header — choose your declaration.',
    });
  }

  return { score, max: 7, findings, detail };
}
