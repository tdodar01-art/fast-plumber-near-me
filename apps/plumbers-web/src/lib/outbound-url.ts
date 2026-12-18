/**
 * Outbound business-website URL hygiene (SHARED — vertical-agnostic).
 *
 * Listing websites arrive from Google Business Profile with the owner's own
 * campaign tags attached (utm_source=google, utm_medium=gbp, gclid, …). Left
 * in place they (a) pollute the Plumber entity's `sameAs` with a tracking URL
 * instead of the business's real homepage and (b) make every visit we send
 * show up in the owner's analytics as Google Business Profile traffic.
 *
 * cleanWebsiteUrl  → the canonical site URL (used for data + schema).
 * referralUrl      → the clean URL tagged as a referral from this directory
 *                    (used only on visible outbound links).
 */

const REFERRAL_SOURCE = "fastplumbernearme.com";

/** Query keys that only exist for someone else's campaign/click tracking. */
const TRACKING_KEY_RE =
  /utm_|utm-|^(gclid|gbraid|wbraid|gad_source|gad_campaignid|fbclid|msclkid|dclid|yclid|mc_cid|mc_eid|y_source|se_campaign|se_action|mibextid|_ga|_gl)$/i;

function parse(url: string): URL | null {
  try {
    const u = new URL(url.trim());
    return u.protocol === "http:" || u.protocol === "https:" ? u : null;
  } catch {
    return null;
  }
}

/** Strip third-party tracking params and fragments. Unparseable → unchanged. */
export function cleanWebsiteUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const u = parse(url);
  if (!u) return url;
  for (const key of [...u.searchParams.keys()]) {
    if (TRACKING_KEY_RE.test(key)) u.searchParams.delete(key);
  }
  u.hash = "";
  return u.toString();
}

/** Clean URL tagged so the business can see the visit came from us. */
export function referralUrl(url: string): string {
  const cleaned = cleanWebsiteUrl(url) ?? url;
  const u = parse(cleaned);
  if (!u) return cleaned;
  u.searchParams.set("utm_source", REFERRAL_SOURCE);
  u.searchParams.set("utm_medium", "referral");
  return u.toString();
}
