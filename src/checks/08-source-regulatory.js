/**
 * check 08 — Source provenance & regulatory transparency
 *
 * The "source operations" bucket from the strategic paper, plus the
 * baseline regulatory artefacts a 2026 AI agent will look for before
 * treating a site as authoritative:
 *
 *   - dateModified / dateCreated on the page (freshness signal)
 *   - /.well-known/security.txt (RFC 9116)
 *   - Terms of service link
 *   - Contact path (mailto: or /contact)
 *   - Privacy policy link
 *
 * One point per artefact, max 5.
 */

export const meta = {
  id: 'source-regulatory',
  title: 'Source provenance & regulatory transparency',
  weight: 5,
  why: 'Freshness, security disclosure, terms, contact, and privacy are the customs-form data on every legitimate source. Absent these, an AI engine treats the page as anonymous prose.',
};

function hasDateSignal($) {
  let found = false;
  $('script[type="application/ld+json"]').each((_, el) => {
    const text = ($(el).contents().first().text() || '').trim();
    if (!text || found) return;
    try {
      const parsed = JSON.parse(text);
      const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
      while (queue.length) {
        const n = queue.shift();
        if (!n || typeof n !== 'object') continue;
        if (n.dateModified || n.dateCreated || n.datePublished) {
          found = true;
          return;
        }
        if (Array.isArray(n['@graph'])) queue.push(...n['@graph']);
      }
    } catch {
      // ignore
    }
  });
  if (found) return true;
  if ($('time[datetime]').length > 0) return true;
  if ($('meta[property="article:modified_time"]').length > 0) return true;
  if ($('meta[property="article:published_time"]').length > 0) return true;
  return false;
}

function findLink($, ...needles) {
  let hit = null;
  $('a[href]').each((_, el) => {
    if (hit) return;
    const href = ($(el).attr('href') || '').toLowerCase();
    const text = ($(el).text() || '').toLowerCase();
    for (const needle of needles) {
      if (href.includes(needle) || text.includes(needle)) {
        hit = $(el).attr('href');
        return;
      }
    }
  });
  return hit;
}

export function run({ $, wellKnown }) {
  const findings = [];
  let score = 0;
  const detail = {};

  // 1. Date signal
  detail.dateSignal = hasDateSignal($);
  if (detail.dateSignal) {
    score += 1;
    findings.push({ level: 'pass', msg: 'Page declares a `dateModified` / `datePublished` (in JSON-LD or `<time>`). Freshness is legible.' });
  } else {
    findings.push({
      level: 'warn',
      msg: 'No dateModified / datePublished signal. AI engines treat undated pages as low-confidence.',
    });
  }

  // 2. security.txt
  detail.securityTxt = !!(wellKnown?.securityTxt && wellKnown.securityTxt.found);
  if (detail.securityTxt) {
    score += 1;
    findings.push({ level: 'pass', msg: '`/.well-known/security.txt` present (RFC 9116).' });
  } else {
    findings.push({
      level: 'info',
      msg: 'No `/.well-known/security.txt`. A 4-line file with a contact email and expiry date is a trust signal an AI customs officer notices.',
    });
  }

  // 3. T&Cs link
  detail.termsLink = findLink($, '/terms', '/tos', 'terms of', 'terms-and-conditions', 'terms_and_conditions');
  if (detail.termsLink) {
    score += 1;
    findings.push({ level: 'pass', msg: `Terms of service link found (\`${detail.termsLink}\`).` });
  } else {
    findings.push({ level: 'warn', msg: 'No visible Terms of Service link. DSA Art. 14 expects publicly-accessible T&Cs.' });
  }

  // 4. Contact path
  detail.contactPath = findLink($, '/contact', 'mailto:', 'contact us');
  if (detail.contactPath) {
    score += 1;
    findings.push({ level: 'pass', msg: `Contact path found (\`${detail.contactPath}\`).` });
  } else {
    findings.push({ level: 'warn', msg: 'No visible contact path. Agents handling disputes or escalations have nowhere to route to.' });
  }

  // 5. Privacy policy
  detail.privacyLink = findLink($, '/privacy', 'privacy-policy', 'privacy policy');
  if (detail.privacyLink) {
    score += 1;
    findings.push({ level: 'pass', msg: `Privacy policy link found (\`${detail.privacyLink}\`).` });
  } else {
    findings.push({ level: 'warn', msg: 'No visible privacy policy link. Regulators (and increasingly, agents) will treat this as missing customs paperwork.' });
  }

  return { score, max: 5, findings, detail };
}
