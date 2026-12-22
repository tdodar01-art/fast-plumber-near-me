import type { Metadata } from "next";
import Link from "next/link";
import { HIRING_GUIDES } from "@/lib/hiring-guides";
import { absoluteUrl } from "@/config/plumbing-routes";
export const metadata: Metadata = {
  title: "Make a clearer plumbing decision",
  description:
    "Practical guides to comparing estimates, assessing major repairs, and choosing a plumber.",
  alternates: { canonical: absoluteUrl("/guides") },
};
export default function Guides() {
  return (
    <div className="fpn">
      <main className="wrap trust">
        <span className="eyebrow">BEFORE YOU BOOK</span>
        <h1>A little preparation. A clearer choice.</h1>
        <p className="lede">
          Know what to ask, what to compare, and what a review can actually tell
          you.
        </p>
        {HIRING_GUIDES.map((g) => (
          <section key={g.slug}>
            <h2>
              <Link href={`/guides/${g.slug}`}>{g.title} →</Link>
            </h2>
            <p>{g.description}</p>
          </section>
        ))}
        <p>
          <Link href="/plumbers">Find a plumber</Link> ·{" "}
          <Link href="/blog">More articles</Link>
        </p>
      </main>
    </div>
  );
}
