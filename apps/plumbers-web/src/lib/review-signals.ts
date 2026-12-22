import type { EvidenceQuote } from "./decision-engine";

// Deliberately conservative excerpt checks. These support curation, not authenticity certification.
const signals = [
  {
    summary:
      "Customers describe clear estimates, pricing explanations, or a bill matching the quote.",
    match:
      /(?:up.?front|clear|explain|before|match|written|detailed|accurate|honou?red|stuck to).{0,65}(?:pric|cost|quot|estimate)|(?:pric|cost|quot|estimate).{0,65}(?:clear|explain|before|match)/i,
  },
  {
    summary: "Customers report no hidden or surprise charges for their own jobs.",
    match: /\b(?:no|without|never any)\s+(?:hidden|surprise).{0,12}(?:fee|charge|cost)/i,
  },
  {
    summary:
      "Customers describe fair or reasonable pricing for their own jobs.",
    match:
      /\b(?:fair|reasonable).{0,25}(?:pric|cost|quot|rate)|(?:pric|cost|quot|rate).{0,25}(?:fair|reasonable)/i,
  },
  {
    summary:
      "Customers describe avoiding extra sales pressure or unnecessary replacement.",
    match:
      /no (?:unnecessary )?up.?sell|(?:did not|didn't|never).{0,25}(?:up.?sell|push|pressure|sell me extra)|no (?:sales |up.?sell )?pressure|repair.{0,60}(?:instead of|rather than).{0,35}replac/i,
  },
];
const negated =
  /\b(?:no|not|wasn't|weren't|isn't|never|hardly|anything but)\s+(?:very\s+)?(?:fair|reasonable|clear|transparent|upfront)\b|\b(?:unfair|unreasonable|unclear|pressured|overcharg)/i;
export function supportedReviewReasons(
  quotes: EvidenceQuote[],
  claimIds: Set<string>,
) {
  const available = quotes.filter(
    (q) =>
      claimIds.has(q.review_id) &&
      (q.rating ?? 0) >= 4 &&
      !!q.author_name?.trim() &&
      !/^(anonymous|unknown|a google user)$/i.test(q.author_name.trim()) &&
      !negated.test(q.quote) &&
      !/(?:hidden|surprise).{0,12}(?:fee|charge|cost)/i.test(
        q.quote.replace(/\b(?:no|without|never any)\s+(?:hidden|surprise).{0,12}(?:fee|charge|cost)s?/gi, "")
      ),
  );
  const matched = available.filter((q) =>
    signals.some((signal) => signal.match.test(q.quote.replace(/\s+/g, " "))),
  );
  const repeated =
    new Set(matched.map((q) => q.review_id)).size >= 2 &&
    new Set(matched.map((q) => (q.author_name ?? "").trim().toLowerCase()))
      .size >= 2;
  if (!repeated) return [];
  const strong = signals
    .filter((signal) => {
      const matches = available.filter((q) =>
        signal.match.test(q.quote.replace(/\s+/g, " ")),
      );
      return (
        new Set(matches.map((q) => q.review_id)).size >= 2 &&
        new Set(matches.map((q) => (q.author_name ?? "").trim().toLowerCase()))
          .size >= 2
      );
    })
    .map((signal) => signal.summary)
    .slice(0, 2);
  return strong.length
    ? strong
    : [
        "Multiple customer accounts describe clear pricing, fair costs, or avoiding extra sales pressure. These are individual experiences, not a guarantee.",
      ];
}
