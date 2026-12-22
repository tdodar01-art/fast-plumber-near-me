import Link from "next/link";
import {
  JOBS,
  selectShortlist,
  type ShortlistCandidate,
} from "@/lib/shortlist";
// This cohort exercises ten existing pages; no new market URLs or copied business facts.
export const EVIDENCE_COHORT = new Set([
  "il/algonquin",
  "il/geneva",
  "co/longmont",
  "co/watkins",
  "va/ashburn",
  "va/centreville",
  "ca/sacramento",
  "ca/rescue",
  "tx/haslet",
  "tx/azle",
]);
export default function MarketEvidenceBrief({
  marketKey,
  city,
  candidates,
}: {
  marketKey: string;
  city: string;
  candidates: ShortlistCandidate[];
}) {
  if (!EVIDENCE_COHORT.has(marketKey)) return null;
  const picks = selectShortlist(candidates, "any", false);
  return (
    <section className="market-evidence-brief">
      <span className="eyebrow">
        READING THE EVIDENCE IN {city.toUpperCase()}
      </span>
      <h2>What supports a call—and what still needs asking.</h2>
      <p>
        {picks.length} business{picks.length === 1 ? " meets" : "es meet"} our
        current shortlist standard among {candidates.length} directory records
        considered. That is an evidence threshold, not a count of all good
        plumbers nearby.
      </p>
      {picks.map((p) => {
        const jobs = JOBS.filter(
          (j) => j.category && (p.services[j.category] ?? 0) > 0,
        );
        return (
          <article key={p.id}>
            <h3>
              <Link href={`/plumber/${p.slug}`}>{p.name}</Link>
            </h3>
            <p>
              <b>Our reading:</b> {p.fairDealing.join(" ")}
            </p>
            <p>
              <b>Job context:</b>{" "}
              {jobs.length
                ? jobs.map((j) => j.label).join(", ") +
                  " appear in the existing review analysis."
                : "The analysis does not establish a match to a specific job filter."}{" "}
              Service mentions describe review coverage, not confirmed current
              capabilities.
            </p>
            <p>
              <b>Limits:</b>{" "}
              {p.updated ? `Newest available evidence: ${p.updated}. ` : ""}We
              have not confirmed today&apos;s dispatch charge, service area,
              availability or repair policy. Ask for an estimate and approval of
              any changes before work.
            </p>
          </article>
        );
      })}
      {!picks.length && (
        <p>
          There is currently insufficient qualifying evidence for an affirmative
          suggestion. The directory below remains available for research.
        </p>
      )}
      <p>
        <Link href="/guides/compare-plumbing-estimates">
          Use the estimate comparison questions →
        </Link>{" "}
        ·{" "}
        <Link href="/methodology#shortlist-standard">
          See the evidence standard
        </Link>
      </p>
    </section>
  );
}
