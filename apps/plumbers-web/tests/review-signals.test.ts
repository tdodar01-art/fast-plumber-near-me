import assert from "node:assert/strict";
import { test } from "node:test";
import { supportedReviewReasons } from "../src/lib/review-signals";
import type { EvidenceQuote } from "../src/lib/decision-engine";
const q = (id: string, text: string, author = id): EvidenceQuote => ({
  review_id: id,
  quote: text,
  author_name: author,
  rating: 5,
  dimension: "pricing_fairness",
});
test("citation existence cannot turn punctuality or HVAC maintenance into no-upsell evidence", () => {
  assert.deepEqual(
    supportedReviewReasons(
      [
        q("a", "Thorough evaluation of furnace."),
        q("b", "Great same day service. Arrived on time."),
      ],
      new Set(["a", "b"]),
    ),
    [],
  );
});
test("two directly supported accounts produce bounded curation without repeating model claims", () => {
  const result = supportedReviewReasons(
    [
      q("a", "They explained the estimate before work."),
      q("b", "A fair price for my job."),
    ],
    new Set(["a", "b"]),
  );
  assert.equal(result.length, 1);
  assert.match(result[0], /individual experiences/);
});
test("duplicate authors, negative phrasing and uncited evidence cannot establish a pattern", () => {
  assert.deepEqual(
    supportedReviewReasons(
      [q("a", "Fair price", "Same"), q("b", "Fair price", "same")],
      new Set(["a", "b"]),
    ),
    [],
  );
  assert.deepEqual(
    supportedReviewReasons(
      [q("a", "Not fair pricing."), q("b", "Fair price")],
      new Set(["a", "b"]),
    ),
    [],
  );
  assert.deepEqual(
    supportedReviewReasons(
      [q("a", "Fair price"), q("b", "Fair price")],
      new Set(["a"]),
    ),
    [],
  );
});

import { normalizeJobEvidence } from "../src/config/plumbing-job-evidence";
test("job matching resolves legacy service keys without double-counting overlapping aliases", () => {
  const counts = normalizeJobEvidence({
    "toilet-repair": { count: 4 },
    toilet: { count: 3 },
    "sump-pump-repair": { count: 2 },
  });
  assert.equal(counts.toilet, 4);
  assert.equal(counts["sump-pump"], 2);
  assert.equal(counts["water-heater"], 0);
});

test("no hidden charges is positive evidence while actual surprise fees and unfair pricing are not", () => {
  const ids = new Set(["a", "b"]);
  assert.equal(supportedReviewReasons([q("a", "No hidden fees on my job."), q("b", "A written estimate before starting.")], ids).length, 1);
  for (const text of ["Unfair price", "The price was not fair", "No clear estimate", "Fair price but hidden fees were added", "The quote was unclear"]) {
    assert.deepEqual(supportedReviewReasons([q("a", text), q("b", "A fair price")], ids), [], text);
  }
});
test("anonymous or missing reviewer names cannot establish two attributed accounts", () => {
  for (const name of ["", "Anonymous", "Unknown"]) assert.deepEqual(supportedReviewReasons([q("a", "Fair price", name), q("b", "Fair price")], new Set(["a", "b"])), []);
});
