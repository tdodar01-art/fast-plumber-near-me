import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { HIRING_GUIDES } from "@/lib/hiring-guides";
import { absoluteUrl } from "@/config/plumbing-routes";
export const dynamicParams = false;
export function generateStaticParams() {
  return HIRING_GUIDES.map((g) => ({ slug: g.slug }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const g = HIRING_GUIDES.find((g) => g.slug === slug);
  return g
    ? {
        title: g.title,
        description: g.description,
        alternates: { canonical: absoluteUrl(`/guides/${slug}`) },
      }
    : {};
}
export default async function Guide({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const g = HIRING_GUIDES.find((g) => g.slug === slug);
  if (!g) notFound();
  return (
    <div className="fpn">
      <article className="wrap trust hiring-guide">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link> › <Link href="/guides">Hiring guides</Link>
        </nav>
        <span className="eyebrow">A CLEARER DECISION</span>
        <h1>{g.title}</h1>
        <p className="lede">{g.intro}</p>
        <p className="stamp">
          Fast Plumber Near Me · Prepared December 22, 2026 · Consumer hiring
          guidance
        </p>
        {g.sections.map((s) => (
          <section key={s.title}>
            <h2>{s.title}</h2>
            <p>{s.body}</p>
            {s.questions && (
              <ul>
                {s.questions.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <section>
          <h2>Keep a simple call record</h2>
          <p>
            Company · date · diagnostic fee · proposed scope · written price ·
            exclusions · change approval · next step. Keep private addresses and
            payment information in your own records.
          </p>
          <p>
            <Link href="/partners#checklist">
              Open the printable hiring checklist →
            </Link>
          </p>
        </section>
        <section>
          <h2>Sources and scope</h2>
          <p>
            The FTC advises homeowners to compare written estimates and avoid
            pressure when hiring for home improvements. Our questions apply that
            general guidance to plumbing decisions. This article provides no
            local price averages or trade diagnosis.
          </p>
          <a href="https://consumer.ftc.gov/features/pass-it-on/home-repair-scams">
            FTC: Home Repair Scams
          </a>{" "}
          · <Link href="/methodology">How our review curation works</Link>
        </section>
        <aside className="call-prep">
          <div>
            <h2>Find options for your job</h2>
            <p>
              Compare the review evidence, then confirm fees and availability
              directly.
            </p>
            <Link href="/plumbers">Find a plumber →</Link>
          </div>
        </aside>
        <nav aria-label="More hiring guides">
          {HIRING_GUIDES.filter((x) => x.slug !== slug).map((x) => (
            <p key={x.slug}>
              <Link href={`/guides/${x.slug}`}>{x.title} →</Link>
            </p>
          ))}
        </nav>
      </article>
    </div>
  );
}
