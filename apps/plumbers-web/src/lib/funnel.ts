export const FUNNEL_EVENTS = [
  "market_visit",
  "shortlist_shown",
  "no_match",
  "job_selected",
  "urgency_selected",
  "comparison_opened",
  "shortlist_shared",
  "call_intent",
  "contact_answered",
  "contact_no_answer",
  "contact_scheduled",
] as const;
export type FunnelEvent = (typeof FUNNEL_EVENTS)[number];
export function trackFunnel(
  event: FunnelEvent,
  context: {
    market: string;
    job?: string;
    count?: number;
    businessId?: string;
  },
) {
  if (!["www.fastplumbernearme.com", "fastplumbernearme.com"].includes(window.location.hostname)) return Promise.resolve(false);
  const ref =
    new URLSearchParams(window.location.search).get("utm_source") ?? "";
  let source = /^[a-z0-9_-]{1,40}$/i.test(ref) ? ref : "";
  if (!source && document.referrer) {
    try {
      const host = new URL(document.referrer).hostname;
      if (host !== window.location.hostname) source = host.slice(0, 100);
    } catch {
      /* Ignore invalid referrers. */
    }
  }
  try {
    if (source) sessionStorage.setItem("fpn_acquisition_source", source);
    else source = sessionStorage.getItem("fpn_acquisition_source") ?? "";
  } catch {
    /* Tracking remains optional when browser storage is unavailable. */
  }
  source ||= "direct-or-unknown";
  return fetch("/api/track-funnel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, ...context, source }),
    keepalive: true,
  })
    .then(async (r) => r.ok && (await r.json()).recorded === true)
    .catch(() => false);
}
