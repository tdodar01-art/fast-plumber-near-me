export interface HiringGuide {
  slug: string;
  title: string;
  description: string;
  intro: string;
  sections: { title: string; body: string; questions?: string[] }[];
}
export const HIRING_GUIDES: HiringGuide[] = [
  {
    slug: "compare-plumbing-estimates",
    title: "Compare plumbing estimates without guessing",
    description:
      "A practical worksheet for comparing scope, diagnostic charges, exclusions, and approval of extra work.",
    intro:
      "Two prices are only comparable when they buy the same work. Start with the problem and the proposed result, then compare what each plumber has included. A lower number can mean a smaller scope; a higher number needs an explanation, too.",
    sections: [
      {
        title: "Write one brief for every company",
        body: "Describe the symptom, where it occurs, when it began, and work already attempted. Ask each company to explain what they can price now and what needs an on-site diagnosis. Keep a phone estimate separate from a fixed written quote after inspection.",
        questions: [
          "What is the charge for the visit if I decline the repair?",
          "Is this a fixed price, an estimate, or time and materials?",
          "What findings could change the proposed work?",
        ],
      },
      {
        title: "Compare the whole scope",
        body: "Make three columns on paper: Company A, Company B, and unresolved questions. For each, record diagnosis, proposed work, parts or equipment, labor, access to the pipe, removal, cleanup, and restoration. Ask whether permits, taxes and disposal apply and whether they are included. Mark unknown items as unknown rather than zero.",
        questions: [
          "Does this include opening and restoring the wall or floor?",
          "What equipment model or parts are included?",
          "Who handles any required permit and inspection?",
          "What warranty applies to labor and parts, and what is excluded?",
        ],
      },
      {
        title: "Agree on how changes will work",
        body: "Ask how the plumber will document an unexpected finding and obtain approval before additional work. Keep the original scope and any approved changes together. If two final totals differ, first check whether the work differs; price alone does not establish an overcharge.",
        questions: [
          "Will you stop and explain the revised scope and price before extra work?",
          "What amount is due now, and what triggers the remaining payments?",
        ],
      },
      {
        title: "Choose with the unanswered questions visible",
        body: "Compare the explanation as well as the number. An expensive line item may be justified by a different repair method or access requirement. Ask for that difference in plain language. For a planned job, get another comparable estimate when the explanation is incomplete. Our directory cannot establish a fair local price from review anecdotes.",
      },
    ],
  },
  {
    slug: "expensive-plumbing-repair",
    title: "When a plumbing repair turns expensive",
    description:
      "Questions to ask about the diagnosis, repair alternatives, and a second opinion before approving major work.",
    intro:
      "A large estimate deserves a clear explanation. Separate the immediate problem from the proposed permanent repair, then ask what evidence supports the work. This is a hiring checklist, not a remote diagnosis.",
    sections: [
      {
        title: "Understand what needs attention now",
        body: "Ask the attending professional what is actively failing, what needs immediate attention, and what can wait for a comparison. Ask what a temporary measure would and would not accomplish. If there is an urgent hazard, seek appropriate emergency assistance; do not delay necessary help to finish a shopping exercise.",
        questions: [
          "Which part of this proposal addresses the immediate failure?",
          "What could happen if the permanent work waits?",
          "Is there a safe temporary option, and what would it cost?",
        ],
      },
      {
        title: "Ask to see the basis for the recommendation",
        body: "Request the diagnosis in writing and ask the plumber to explain any images, test results or observations used. For camera-based proposals, ask for a copy of the recording if available and where the problem was located. An image by itself is not a diagnosis you should have to interpret alone.",
        questions: [
          "What finding makes this repair necessary?",
          "What alternative explanations were considered?",
          "What additional testing would reduce uncertainty?",
        ],
      },
      {
        title: "Compare repair and replacement on the same terms",
        body: "Ask why a smaller repair is unsuitable, what replacement solves, and which uncertainties remain. Compare access work, restoration, warranty and expected limitations. A replacement recommendation can be reasonable; a company should still be able to explain its reasoning without relying on a deadline to make the decision for you.",
        questions: [
          "What are the practical alternatives and their limitations?",
          "Does the estimate include access, cleanup and restoration?",
          "What happens if the proposed work does not resolve the symptom?",
        ],
      },
      {
        title: "Use a second opinion to resolve a question",
        body: "When timing allows, give another plumber the same symptom description and ask for an assessment. Keep the written proposals so you can compare their diagnoses and scope. A second opinion is most useful when it explains why approaches differ, rather than merely producing a lower number. Review anecdotes about someone else's savings do not establish what your repair should cost.",
      },
    ],
  },
  {
    slug: "choose-a-plumber",
    title: "Choose a plumber without sales pressure",
    description:
      "Look for specific review patterns, ask useful booking questions, and keep control of the decision.",
    intro:
      "The most useful recommendation explains behavior: what customers say happened when a price changed, a repair was uncertain, or something needed fixing afterward. A star average alone cannot answer those questions.",
    sections: [
      {
        title: "Look for a pattern that fits your job",
        body: "Read accounts about similar work. Separate a quick faucet repair from a major sewer project. Look for concrete descriptions of estimates, alternatives, scheduling and follow-through. Several specific accounts are more informative than repeated generic praise, but reviews still cannot prove authenticity or predict your outcome.",
        questions: [
          "Do the accounts describe work similar to mine?",
          "Do customers explain what happened, or only give a rating?",
          "How recent is the evidence, and what remains unknown?",
        ],
      },
      {
        title: "Ask the booking questions before dispatch",
        body: "Confirm service coverage and ask about diagnostic, dispatch and after-hours charges. Record the answer and whether any charge is credited toward a repair. A stated 24-hour service does not establish that someone can attend your address now.",
        questions: [
          "What will I owe if I decide not to proceed after diagnosis?",
          "Will I receive an estimate before repair work starts?",
          "What arrival window can you actually offer?",
        ],
      },
      {
        title: "Keep the decision yours",
        body: "Ask for the reason behind each option and enough written detail to understand the choice. Take time to compare planned work when circumstances allow. A promotion does not answer whether the repair is needed. For credentials, check the applicable official authority and match the business identity; reviews are not license or insurance verification.",
        questions: [
          "Can you explain the repair option as well as replacement?",
          "May I keep a copy of the proposed scope and price?",
          "How do you handle a problem after the work is complete?",
        ],
      },
      {
        title: "Use our curation as a starting point",
        body: "We synthesize existing review evidence into reasons to consider a business and questions to resolve before booking. The shortlist uses stricter evidence checks than the wider directory. Limited evidence means we cannot yet recommend confidently; it does not establish that a company is bad. Supporting attribution is available on profiles so you can inspect the basis of an assessment.",
      },
    ],
  },
];
