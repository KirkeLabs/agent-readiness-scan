/**
 * check 01 — Per-bot crawler policy
 *
 * The "customs house" foundation. Does robots.txt name the major AI bots
 * individually with explicit allow/disallow rules, or is the site silent
 * (default-permissive) about them? The article's central argument is that
 * the new web bargain is declared-role-for-access — and the first
 * declaration is your robots.txt directive per bot UA.
 *
 * Categories:
 *   training        — GPTBot, ClaudeBot, Google-Extended, anthropic-ai,
 *                     CCBot, Bytespider, Amazonbot, Applebot-Extended,
 *                     meta-externalagent
 *   grounding       — OAI-SearchBot, PerplexityBot, Claude-Web
 *   user-directed   — ChatGPT-User, Claude-User
 */

export const meta = {
  id: 'per-bot-policy',
  title: 'Per-bot crawler policy',
  weight: 10,
  why: 'robots.txt is the customs declaration. A site that names individual AI bots with explicit rules is bargaining; one that is silent is default-permissive on every front.',
};

const TRAINING_BOTS = [
  'GPTBot',
  'ClaudeBot',
  'Google-Extended',
  'anthropic-ai',
  'CCBot',
  'Bytespider',
  'Amazonbot',
  'Applebot-Extended',
  'meta-externalagent',
];
const GROUNDING_BOTS = ['OAI-SearchBot', 'PerplexityBot', 'Claude-Web'];
const USER_DIRECTED_BOTS = ['ChatGPT-User', 'Claude-User'];

export function run({ robotsTxt }) {
  const findings = [];

  if (!robotsTxt) {
    findings.push({
      level: 'fail',
      msg: 'No robots.txt found. Every AI bot is implicitly allowed — the site has not declared any access posture.',
    });
    return { score: 0, max: 10, findings, detail: { named: [] } };
  }

  // Find every User-agent block name (case-insensitive matching against bot list).
  const named = new Set();
  const lines = robotsTxt.split(/\r?\n/);
  for (const line of lines) {
    const m = /^\s*user-agent\s*:\s*(.+?)\s*$/i.exec(line);
    if (!m) continue;
    const ua = m[1].trim();
    if (ua === '*') continue;
    for (const bot of [...TRAINING_BOTS, ...GROUNDING_BOTS, ...USER_DIRECTED_BOTS]) {
      if (ua.toLowerCase() === bot.toLowerCase()) named.add(bot);
    }
  }

  const namedTraining = TRAINING_BOTS.filter((b) => named.has(b));
  const namedGrounding = GROUNDING_BOTS.filter((b) => named.has(b));
  const namedUserDirected = USER_DIRECTED_BOTS.filter((b) => named.has(b));
  const totalNamed = named.size;

  // Score by breadth + category coverage.
  let score;
  if (totalNamed === 0) {
    score = 3;
    findings.push({
      level: 'warn',
      msg: 'robots.txt exists but names no AI bots individually. To an AI customs officer this looks like a default-permissive port.',
    });
  } else if (totalNamed <= 3) {
    score = 6;
    findings.push({
      level: 'warn',
      msg: `${totalNamed} AI bot(s) named explicitly (${[...named].join(', ')}). A start, but coverage of the major training + grounding + user-directed crawlers is thin.`,
    });
  } else if (totalNamed <= 7) {
    score = 8;
    findings.push({
      level: 'pass',
      msg: `${totalNamed} AI bots named explicitly. Good coverage breadth.`,
    });
  } else {
    score = 10;
    findings.push({
      level: 'pass',
      msg: `${totalNamed} AI bots named explicitly — comprehensive customs declaration.`,
    });
  }

  // Bonus / penalty for category coverage.
  const categories = [
    namedTraining.length > 0,
    namedGrounding.length > 0,
    namedUserDirected.length > 0,
  ].filter(Boolean).length;
  if (totalNamed > 0 && categories < 2) {
    findings.push({
      level: 'warn',
      msg: 'Rules cover only one of the three AI-bot categories (training / grounding / user-directed). Distinguish between them — a bot training a foundation model is not the same kind of visitor as one fetching on a user\'s behalf.',
    });
    score = Math.max(score - 1, 3);
  } else if (categories === 3) {
    findings.push({
      level: 'pass',
      msg: 'Rules cover training, grounding, and user-directed bots — the three customs declarations a 2026 AI port expects.',
    });
  }

  return {
    score,
    max: 10,
    findings,
    detail: {
      named: [...named],
      categoryCoverage: { training: namedTraining, grounding: namedGrounding, userDirected: namedUserDirected },
    },
  };
}
