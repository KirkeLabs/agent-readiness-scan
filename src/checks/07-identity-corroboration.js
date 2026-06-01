/**
 * check 07 — Brand identity corroboration
 *
 * AI engines resolve a brand to an entity by following its sameAs graph
 * out to registry-grade sources (Wikidata, Crunchbase, OpenCorporates,
 * Companies House, SEC EDGAR, GLEIF LEI) — sources that are themselves
 * widely indexed and trusted.
 *
 * Social profiles (LinkedIn, GitHub) are corroborating signals, but
 * registry-grade is what turns "a website" into "an entity an AI engine
 * will confidently cite."
 */

export const meta = {
  id: 'identity-corroboration',
  title: 'Brand identity corroboration',
  weight: 8,
  why: 'A sameAs link to Wikidata or Companies House is a verifiable, registry-grade entity claim. A site with three registry-grade sameAs links has a closed identity loop; one without is a brand the AI must guess at.',
};

const REGISTRY_PATTERNS = [
  { name: 'Wikidata', re: /(^|\/\/)(www\.)?wikidata\.org\/(wiki|entity)\/Q\d+/i },
  { name: 'Crunchbase', re: /(^|\/\/)(www\.)?crunchbase\.com\/organization\//i },
  { name: 'OpenCorporates', re: /(^|\/\/)(www\.)?opencorporates\.com\/companies\//i },
  { name: 'Companies House (UK)', re: /find-and-update\.company-information\.service\.gov\.uk\/company\//i },
  { name: 'SEC EDGAR', re: /(www\.)?sec\.gov\/(cgi-bin\/browse-edgar|edgar|cgi-bin\/browse|data\.sec\.gov)/i },
  { name: 'GLEIF / LEI', re: /(www\.)?(gleif\.org|lei\.info)\//i },
  { name: 'ORCID', re: /orcid\.org\/[0-9X-]+/i },
];
const SOCIAL_PATTERNS = [
  { name: 'LinkedIn', re: /(^|\/\/)(www\.)?linkedin\.com\/(company|in)\//i },
  { name: 'GitHub', re: /(^|\/\/)(www\.)?github\.com\/[^/]+\/?$|github\.com\/[^/]+\/[^/]+/i },
];

function collectSameAs($) {
  const found = new Set();
  $('script[type="application/ld+json"]').each((_, el) => {
    const text = ($(el).contents().first().text() || '').trim();
    if (!text) return;
    let nodes;
    try {
      nodes = JSON.parse(text);
    } catch {
      return;
    }
    const queue = Array.isArray(nodes) ? [...nodes] : [nodes];
    while (queue.length) {
      const n = queue.shift();
      if (!n || typeof n !== 'object') continue;
      if (Array.isArray(n.sameAs)) {
        for (const u of n.sameAs) if (typeof u === 'string') found.add(u);
      } else if (typeof n.sameAs === 'string') {
        found.add(n.sameAs);
      }
      if (Array.isArray(n['@graph'])) queue.push(...n['@graph']);
      for (const k of ['founder', 'employee', 'contributor', 'publisher']) {
        if (n[k]) queue.push(n[k]);
      }
    }
  });
  return [...found];
}

export function run({ $ }) {
  const findings = [];
  const detail = { sameAsUrls: [], registry: [], social: [] };

  const urls = collectSameAs($);
  detail.sameAsUrls = urls;

  for (const u of urls) {
    for (const p of REGISTRY_PATTERNS) {
      if (p.re.test(u) && !detail.registry.includes(p.name)) detail.registry.push(p.name);
    }
    for (const p of SOCIAL_PATTERNS) {
      if (p.re.test(u) && !detail.social.includes(p.name)) detail.social.push(p.name);
    }
  }

  const reg = detail.registry.length;
  const soc = detail.social.length;

  let score;
  if (reg === 0 && soc === 0) {
    score = 0;
    findings.push({
      level: 'fail',
      msg: 'No sameAs links found anywhere in JSON-LD. Nothing corroborates the brand\'s identity to an AI engine — it has to guess who you are.',
    });
  } else if (reg === 0 && soc >= 1) {
    score = 2 + Math.min(soc - 1, 1);
    findings.push({
      level: 'warn',
      msg: `Social profile(s) declared (${detail.social.join(', ')}) but no registry-grade source. Add Wikidata, Crunchbase, OpenCorporates, Companies House, SEC EDGAR or GLEIF LEI to lift the identity claim.`,
    });
  } else if (reg === 1) {
    score = 5;
    findings.push({
      level: 'warn',
      msg: `1 registry-grade source (${detail.registry[0]}). Aim for 3 — a single source is a corroboration of one; three is a graph.`,
    });
  } else if (reg === 2) {
    score = 6;
    findings.push({
      level: 'warn',
      msg: `2 registry-grade sources (${detail.registry.join(', ')}). One more closes the loop.`,
    });
  } else {
    score = 8;
    findings.push({
      level: 'pass',
      msg: `${reg} registry-grade sources (${detail.registry.join(', ')}). Identity graph is closed.`,
    });
  }

  if (soc > 0 && reg > 0) {
    findings.push({
      level: 'pass',
      msg: `Social corroboration also present: ${detail.social.join(', ')}.`,
    });
  }

  if (!detail.registry.includes('Wikidata')) {
    findings.push({
      level: 'warn',
      msg: 'No Wikidata reference. Wikidata is the upstream graph feeding Google Knowledge Panels and major-model entity resolution — creating an item lifts every other sameAs claim.',
    });
  }

  return { score, max: 8, findings, detail };
}
