import { normalizeJobEvidence } from "@/config/plumbing-job-evidence";
import { supportedReviewReasons } from "./review-signals";
import type { SynthesizedPlumber } from "./plumber-data";
import type { ShortlistCandidate } from "./shortlist";
import {
  reviewsReadCount,
  newestReviewLabel,
  sourceLabel,
} from "./report-card";
/**
 * Phrasings that describe fair dealing (the shortlist promise): honest advice,
 * no pressure, and pricing the customer could see coming — clear or written
 * estimates, no hidden charges, a bill that matched the quote, options
 * explained before work starts. "Cheaper than a competitor" alone is NOT fair
 * dealing and deliberately does not match. The evidence bar is unchanged: a
 * matching claim still needs two distinct attributed 4★+ quotes.
 */
const FAIR_DEALING_RE = new RegExp(
  [
    "upfront|up.front|no.up.?sell|no.pressure|honest|transparen|fair pric",
    "repair.{0,25}replac",
    "no.(hidden|surprise).{0,3}(charge|fee|cost|pric)|no.surprises?\\b",
    "(fair|reasonabl[ey]|clear|written|detailed|accurate).{0,6}(pric|quote|estimate|rate|cost)",
    "(came|coming|comes) in (at|under|below).{0,14}(quote|estimate)",
    "(stuck to|honou?red|matched).{0,14}(quote|estimate)",
    "options.{0,25}before",
  ].join("|"),
  "i",
);

/** Keep review bodies and private data out of the client payload. */
export function shortlistData(p: SynthesizedPlumber): ShortlistCandidate {
  return shortlistDataAt(p, Date.now());
}

/** Frozen-clock entry point for reproducible evidence audits. */
export function shortlistDataAt(p: SynthesizedPlumber, now: number): ShortlistCandidate {
  const concerns = [
    ...(p.synthesis?.redFlags ?? []),
    ...(p.synthesis?.weaknesses ?? []),
  ];
  const quotes = new Map(
    (p.evidence_quotes ?? [])
      .filter(
        (q) =>
          q.review_id &&
          q.quote &&
          q.author_name &&
          sourceLabel(q.source) &&
          q.published_at &&
          Number.isFinite(Date.parse(q.published_at)),
      )
      .map((q) => [q.review_id, q]),
  );
  const cited = (
    claim: { supporting_review_ids: string[] },
    positive = false,
  ) =>
    new Set(
      (claim.supporting_review_ids ?? []).filter(
        (id) =>
          quotes.has(id) && (!positive || (quotes.get(id)?.rating ?? 0) >= 4),
      ),
    ).size;
  const claimIds = new Set(
    (p.synthesis?.strengthsEvidence ?? [])
      .filter(
        (c) =>
          !/dishonest|not.{0,12}(honest|transparent|upfront|fair)|lack.{0,12}transparen/i.test(
            c.text,
          ) &&
          FAIR_DEALING_RE.test(c.text),
      )
      .flatMap((c) => c.supporting_review_ids ?? []),
  );
  const fairDealing = supportedReviewReasons(
    Array.from(quotes.values()),
    claimIds,
  );

  const repeatedSalesConcern = [
    ...(p.synthesis?.redFlagsEvidence ?? []),
    ...(p.synthesis?.weaknessesEvidence ?? []),
  ].some(
    (c) =>
      cited(c) >= 2 &&
      /pressure|bait.and.switch|unnecessary|upsell|up.sell|surprise.fee|quote.{0,30}(grew|increas|chang)/i.test(
        c.text,
      ),
  );
  const scored =
    p.scores?.method !== "no_reviews" &&
    p.scores?.method !== "keyword_fallback" &&
    (p.scores?.review_count_used ?? 0) >= 10;
  const concern = concerns.find(
    (s) =>
      !/dimension|\d+\s*[/]\s*100|\d+.?\d*%|themeCounts|reviewConsistency|[A-Za-z0-9_-]{20,}|not enough|insufficient|\w+_\w+|\w+=/i.test(
        s,
      ),
  );
  const latestTimestamp = Math.max(
    0,
    ...Array.from(quotes.values()).map((q) => Date.parse(q.published_at!)),
  );
  return {
    active: p.businessStatus === "OPERATIONAL",
    // Evaluated server-side and serialized, keeping hydration deterministic.
    evidenceCurrent:
      latestTimestamp <= now && latestTimestamp >= now - 365 * 86400000,
    id: p.placeId,
    name: p.name,
    slug: p.slug,
    phone: p.phone,
    website: p.website,
    rating: p.googleRating,
    googleCount: p.googleReviewCount,
    analyzed: reviewsReadCount(p),
    quotes: quotes.size,
    is24Hour: p.is24Hour,
    verdict: p.decision?.verdict ?? null,
    score: p.synthesis?.score ?? 0,
    services: normalizeJobEvidence(p.synthesis?.servicesMentioned ?? {}),
    concern: concern ?? null,
    updated: newestReviewLabel(p),
    fairDealing,
    repeatedSalesConcern,
    // Existing red flags require human review before an affirmative recommendation.
    needsEditorialReview: (p.synthesis?.redFlags ?? []).some(
      (text) => !/^not enough|^insufficient/i.test(text),
    ),
    reliability: scored ? (p.scores?.reliability ?? null) : null,
    pricing: scored ? (p.scores?.pricing_fairness ?? null) : null,
  };
}
