/** Read-only snapshot audit. Run from app root with pnpm exec tsx scripts/audit-curation.ts. */
import { getMarkets, getMarketPlumbers } from "../src/lib/markets";
import { shortlistData } from "../src/lib/shortlist-data";
import { selectShortlist } from "../src/lib/shortlist";
import { EVIDENCE_COHORT } from "../src/components/curated/MarketEvidenceBrief";
const rows = getMarkets().map((m) => ({
  m,
  candidates: getMarketPlumbers(m).map(shortlistData),
}));
console.log(
  "# Review-curation evidence audit\n\nSnapshot checked October 23, 2026. Read-only committed data; no fresh scraping or independent business verification.\n",
);
console.log(
  `${rows.length} markets; ${rows.filter((r) => selectShortlist(r.candidates, "any", false).length).length} markets with a qualifying general suggestion.\n`,
);
console.log(
  "## Ten-page evidence cohort\n\nThese pages receive a source-derived decision brief. Nearby markets can share businesses. This is not ten independent investigations or confirmed service areas.\n",
);
console.log(
  "| Market | Qualifying options | Supporting review IDs |\n| --- | --- | --- |",
);
for (const { m, candidates } of rows.filter((r) =>
  EVIDENCE_COHORT.has(`${r.m.st}/${r.m.slug}`),
)) {
  const picks = selectShortlist(candidates, "any", false);
  const source = getMarketPlumbers(m);
  const ids = picks.flatMap(
    (p) =>
      source
        .find((s) => s.placeId === p.id)
        ?.evidence_quotes?.map((q) => q.review_id)
        .filter(Boolean) ?? [],
  );
  console.log(
    `| ${m.st}/${m.slug} | ${picks.map((p) => p.name).join("; ") || "None"} | ${ids.join(", ")} |`,
  );
}
console.log(
  "\n## Next analysis priorities\n\nResolve claim-to-excerpt mismatches against cached source reviews; recover longer relevant passages where available; retain negative evidence; refresh stale evidence deliberately within budget. Missing support must remain unknown. Never pad a shortlist to meet a market-count target. MPT has no usable scored review corpus in this snapshot and remains a source-analysis gap, not a negative assessment.\n",
);
