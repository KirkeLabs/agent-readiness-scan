/**
 * check 06 — Agent-actionable Product/Offer
 *
 * Even with ACP/UCP manifests, an agent needs structured-data per product
 * to compare and transact. The required Offer surface for agentic
 * checkout, drawn from Google Merchant Center spec + the agentic-commerce
 * consensus as of mid-2026:
 *
 *   REQUIRED       price, priceCurrency, availability
 *   RECOMMENDED    priceValidUntil (future), shippingDetails,
 *                  acceptedPaymentMethod, hasMerchantReturnPolicy,
 *                  aggregateRating
 *
 * If no Product JSON-LD is present at all, this dimension is graded
 * not-applicable (neutral 4/7 — same pattern as the on-chain dimension
 * in ai-legibility-scan).
 */

export const meta = {
  id: 'product-offer',
  title: 'Agent-actionable Product/Offer',
  weight: 7,
  why: 'Conversational commerce reads structured offers, not landing-page prose. An Offer missing shippingDetails or priceValidUntil is invisible to a comparison agent — even if the brand is willing to sell.',
};

function collectJsonLd($) {
  const out = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const text = ($(el).contents().first().text() || '').trim();
    if (!text) return;
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) out.push(...parsed);
      else out.push(parsed);
    } catch {
      // skip malformed
    }
  });
  return out;
}

function findProducts(nodes) {
  const products = [];
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    const type = n['@type'];
    if (type === 'Product' || (Array.isArray(type) && type.includes('Product'))) {
      products.push(n);
    }
    if (Array.isArray(n['@graph'])) n['@graph'].forEach(walk);
    if (Array.isArray(n.itemListElement)) n.itemListElement.forEach(walk);
  };
  nodes.forEach(walk);
  return products;
}

function extractOffer(product) {
  let offer = product.offers;
  if (Array.isArray(offer)) offer = offer[0];
  return offer && typeof offer === 'object' ? offer : null;
}

export function run({ $ }) {
  const findings = [];
  const detail = { productCount: 0, offerFields: {} };

  const nodes = collectJsonLd($);
  const products = findProducts(nodes);
  detail.productCount = products.length;

  if (products.length === 0) {
    findings.push({
      level: 'info',
      msg: 'No Product schema detected — this dimension is not applicable to non-commerce sites. Scored neutral.',
    });
    return { score: 4, max: 7, findings, detail };
  }

  // Aggregate fields across all detected offers.
  const required = ['price', 'priceCurrency', 'availability'];
  const recommended = [
    'priceValidUntil',
    'shippingDetails',
    'acceptedPaymentMethod',
    'hasMerchantReturnPolicy',
    'aggregateRating',
  ];
  const presence = {};
  for (const f of [...required, ...recommended]) presence[f] = false;

  for (const p of products) {
    const offer = extractOffer(p);
    if (!offer) continue;
    for (const f of required) if (offer[f]) presence[f] = true;
    presence.priceValidUntil = presence.priceValidUntil || (offer.priceValidUntil && new Date(offer.priceValidUntil) > new Date());
    presence.shippingDetails = presence.shippingDetails || !!offer.shippingDetails;
    presence.acceptedPaymentMethod = presence.acceptedPaymentMethod || !!offer.acceptedPaymentMethod;
    presence.hasMerchantReturnPolicy =
      presence.hasMerchantReturnPolicy || !!offer.hasMerchantReturnPolicy || !!p.hasMerchantReturnPolicy;
    presence.aggregateRating = presence.aggregateRating || !!p.aggregateRating || !!offer.aggregateRating;
  }
  detail.offerFields = presence;

  const reqCount = required.filter((f) => presence[f]).length;
  const recCount = recommended.filter((f) => presence[f]).length;

  // Required: 0-3 → 0-3 points. Recommended: 0-5 → 0-4 points (capped). Max 7.
  let score = reqCount + Math.min(recCount, 4);

  if (reqCount < 3) {
    findings.push({
      level: 'fail',
      msg: `Offer is missing required field(s): ${required.filter((f) => !presence[f]).join(', ')}. Agents will skip this product in comparison flows.`,
    });
  } else {
    findings.push({
      level: 'pass',
      msg: 'All required Offer fields present (price, priceCurrency, availability).',
    });
  }

  const missingRec = recommended.filter((f) => !presence[f]);
  if (missingRec.length > 0) {
    findings.push({
      level: missingRec.length >= 3 ? 'warn' : 'info',
      msg: `Recommended Offer fields missing: ${missingRec.join(', ')}. Each one closes a comparison-step the agent would otherwise drop you from.`,
    });
  }

  if (!presence.priceValidUntil) {
    findings.push({
      level: 'warn',
      msg: 'No future `priceValidUntil` on the Offer. Conversational-commerce flows treat absent or expired price-validity as a stale-data signal.',
    });
  }

  return { score: Math.min(score, 7), max: 7, findings, detail };
}
