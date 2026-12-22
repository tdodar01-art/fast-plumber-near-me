import type { Metadata } from "next";
import Link from "next/link";
import PrintChecklist from "@/components/curated/PrintChecklist";
import { absoluteUrl } from "@/config/plumbing-routes";
export const metadata: Metadata = {
  title: "A plumbing hiring checklist to share",
  description:
    "A practical resource for home inspectors, agents, property managers and homeowner communities.",
  alternates: { canonical: absoluteUrl("/partners") },
};
export default function Partners() {
  return (
    <div className="fpn">
      <main className="wrap trust partner-kit">
        <span className="eyebrow">HELP SOMEONE MAKE A GOOD CALL</span>
        <h1>A useful next step for your homeowners.</h1>
        <p className="lede">
          Share a hiring checklist and review-based plumber recommendations with
          clients, neighbors or readers. No registration is needed to see
          business phone numbers.
        </p>
        <section>
          <h2>What you are sharing</h2>
          <p>
            Our curation draws on existing customer review evidence. Shortlists
            explain why a business is worth considering and what to ask before
            booking. Payment does not change shortlist order. We do not
            guarantee availability, pricing or workmanship.
          </p>
          <p>
            <Link href="/plumbers">
              Choose a market and copy its shortlist link →
            </Link>
          </p>
          <p>
            Share the link naturally when it helps someone. No required badge,
            endorsement, reciprocal link or favorable coverage.
          </p>
          <Link href="/methodology">Read the recommendation standard →</Link>
        </section>
        <section id="checklist" className="printable-checklist">
          <h2>Before you book a plumber</h2>
          <p>Fast Plumber Near Me · fastplumbernearme.com/partners</p>
          <ol>
            <li>
              Confirm the company serves your address and can handle your job.
            </li>
            <li>
              Ask the diagnostic, dispatch and after-hours fees, including what
              you owe if you decline repairs.
            </li>
            <li>Request the diagnosis, proposed work and price in writing.</li>
            <li>
              Compare included parts, labor, access, disposal, restoration and
              any permits.
            </li>
            <li>Ask how extra work and price changes will be approved.</li>
            <li>
              Ask for repair alternatives and the reason for any replacement
              recommendation.
            </li>
            <li>
              For planned major work, compare another assessment when timing
              allows.
            </li>
            <li>
              Keep the scope, approved changes, warranty terms and invoice.
            </li>
          </ol>
          <p>Company: ____________________ Date: __________</p>
          <p>Visit fee: __________ Proposed scope: ____________________</p>
          <p>Price and exclusions: ____________________________________</p>
          <p>Questions before approval: _______________________________</p>
          <p>
            This checklist supports hiring decisions; it does not diagnose an
            urgent problem.
          </p>
          <PrintChecklist />
        </section>
        <section>
          <h2>A short introduction you can reuse</h2>
          <blockquote>
            Before you hire, compare the scope as well as the price. This
            checklist has useful questions about fees, estimates and changes to
            the job. Fast Plumber Near Me also curates existing review evidence
            to help you decide which companies to consider.
          </blockquote>
          <p>
            <Link href="/guides">Read the homeowner guides →</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
