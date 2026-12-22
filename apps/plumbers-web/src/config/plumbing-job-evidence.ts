/** Review-analysis keys used by different generations of the plumbing pipeline. */
export const PLUMBING_JOB_EVIDENCE: Record<string, string[]> = {
  "drain-cleaning": ["drain-cleaning"],
  "water-heater": ["water-heater"],
  "burst-pipe": ["burst-pipe", "burst-pipe-repair", "water-leak"],
  sewer: ["sewer", "sewer-repair", "sewer-line-replacement"],
  "sump-pump": ["sump-pump", "sump-pump-repair"],
  toilet: ["toilet", "toilet-repair"],
};
export function normalizeJobEvidence(
  services: Record<string, { count?: number } | undefined>,
) {
  const counts = Object.fromEntries(
    Object.entries(services).map(([key, value]) => [key, value?.count ?? 0]),
  );
  for (const [category, aliases] of Object.entries(PLUMBING_JOB_EVIDENCE)) {
    // Overlapping aliases may represent the same reviews. Never add them together.
    counts[category] = Math.max(0, ...aliases.map((key) => counts[key] ?? 0));
  }
  return counts;
}
