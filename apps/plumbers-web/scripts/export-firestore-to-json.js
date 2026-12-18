#!/usr/bin/env node

/**
 * Export plumber data from Firestore back to the static JSON the Next.js site reads.
 *
 * Merges Firestore review synthesis, BBB data, Yelp ratings, and cached
 * review counts into the existing plumbers-synthesized.json. Only touches
 * plumbers whose Firestore updatedAt is newer than the JSON's synthesizedAt.
 *
 * After writing, optionally commits + pushes to trigger a Vercel rebuild.
 *
 * Usage:
 *   node scripts/export-firestore-to-json.js              # export + commit + push
 *   node scripts/export-firestore-to-json.js --no-push    # export only, no git
 *   node scripts/export-firestore-to-json.js --dry-run    # show what would change
 */

const fs = require("fs");
const path = require("path");
const { execSync, spawnSync } = require("child_process");
const { COLLECTIONS } = require("./config/plumbing-directory.cjs");
const { businessProfileSlug } = require("./lib/business-slug");
const {
  prepareJsonArtifact,
  writeJsonArtifact,
} = require("./lib/json-artifact");

// ---------------------------------------------------------------------------
// Config
// ---------------------------------------------------------------------------

const SERVICE_ACCOUNT_PATH = path.join(__dirname, "..", "service-account.json");
const JSON_PATH = path.join(
  __dirname,
  "..",
  "data",
  "synthesized",
  "plumbers-synthesized.json",
);

// Offline, lossless migration of existing artifacts. No credentials, network,
// data refresh, commit or push. This exporter remains the sole data writer.
if (process.argv.includes("--compact-local")) {
  const paths = [
    JSON_PATH,
    path.join(path.dirname(JSON_PATH), "leaderboard.json"),
  ];
  const artifacts = paths
    .filter((file) => fs.existsSync(file))
    .map((file) =>
      prepareJsonArtifact(file, JSON.parse(fs.readFileSync(file, "utf8"))),
    );
  for (const artifact of artifacts) {
    writeJsonArtifact(artifact);
    console.log(
      `${path.basename(artifact.filePath)}: ${(artifact.bytes / 1048576).toFixed(2)} MiB (lossless compact JSON)`,
    );
  }
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Error logging — append-only JSONL via control-center log-error.mjs.
// Surfaced in the /admin error-log UI.
// ---------------------------------------------------------------------------

const LOG_ERROR_CLI =
  process.env.CONTROL_CENTER_LOG_ERROR_CLI ||
  path.resolve(
    __dirname,
    "..",
    "..",
    "..",
    "..",
    "..",
    "control-center",
    "scripts",
    "log-error.mjs",
  );

function logErrorCLI({ entity, severity = "error", message, context }) {
  if (!fs.existsSync(LOG_ERROR_CLI)) return;
  const args = [
    LOG_ERROR_CLI,
    "--project",
    "plumber",
    "--entity",
    entity,
    "--severity",
    severity,
    "--source",
    "export-firestore",
    "--message",
    message,
  ];
  if (context) args.push("--context", JSON.stringify(context));
  const res = spawnSync("node", args, { encoding: "utf-8" });
  if (res.status !== 0) {
    console.error(
      `  [log-error] CLI exited ${res.status}: ${res.stderr || res.stdout}`,
    );
  }
}

// ---------------------------------------------------------------------------
// Load .env.local
// ---------------------------------------------------------------------------

function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

// ---------------------------------------------------------------------------
// Prerequisites
// ---------------------------------------------------------------------------

if (!fs.existsSync(SERVICE_ACCOUNT_PATH)) {
  console.error("ERROR: service-account.json not found.");
  process.exit(1);
}

if (!fs.existsSync(JSON_PATH)) {
  console.error("ERROR: plumbers-synthesized.json not found at:", JSON_PATH);
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Firebase Admin
// ---------------------------------------------------------------------------

const admin = require("firebase-admin");
const serviceAccount = JSON.parse(
  fs.readFileSync(SERVICE_ACCOUNT_PATH, "utf-8"),
);
if (!admin.apps.length) {
  admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
}
const db = admin.firestore();

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  const startedAt = new Date();
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const noPush = args.includes("--no-push");

  console.log("=== Export Firestore → Static JSON ===\n");

  // Load existing JSON
  const jsonData = JSON.parse(fs.readFileSync(JSON_PATH, "utf-8"));
  const plumbers = jsonData.plumbers;
  const plumbersByPlaceId = new Map(plumbers.map((p) => [p.placeId, p]));

  // Load all Firestore plumber docs
  const firestoreSnap = await db.collection(COLLECTIONS.businesses).get();

  // Load all reviews, grouped by plumberId
  const allReviewsSnap = await db.collection(COLLECTIONS.reviews).get();
  const reviewsByPlumber = new Map();
  for (const rdoc of allReviewsSnap.docs) {
    const rd = rdoc.data();
    const pid = rd.plumberId;
    if (!pid || !rd.text) continue;
    if (!reviewsByPlumber.has(pid)) reviewsByPlumber.set(pid, []);
    reviewsByPlumber.get(pid).push({
      author: rd.authorName || "Anonymous",
      rating: rd.rating || 0,
      text: rd.text,
      date: rd.publishedAt || "",
      source: rd.source || "google",
    });
  }

  console.log(
    `Firestore: ${firestoreSnap.size} plumbers, ${allReviewsSnap.size} reviews | JSON: ${plumbers.length} plumbers\n`,
  );

  let updated = 0;
  let unchanged = 0;
  let added = 0;
  const affectedCities = new Set();

  for (const doc of firestoreSnap.docs) {
    const fd = doc.data();
    const placeId = fd.googlePlaceId || doc.id;
    const existing = plumbersByPlaceId.get(placeId);

    if (!existing) {
      // Plumber in Firestore but not in JSON — could be from a different scrape source
      // Only add if it has minimum required fields
      if (!fd.businessName || !fd.address?.city) continue;

      const plumberReviews = reviewsByPlumber.get(doc.id) || [];
      const newEntry = buildJsonEntry(fd, placeId, plumberReviews);
      plumbers.push(newEntry);
      plumbersByPlaceId.set(placeId, newEntry);
      added++;
      (fd.serviceCities || []).forEach((c) => affectedCities.add(c));
      console.log(`  + ${fd.businessName} (new — not in JSON)`);
      continue;
    }

    // Check if Firestore data is newer
    const fsUpdated = fd.updatedAt?.toDate?.() || new Date(0);
    const jsonSynthAt = existing.synthesis?.synthesizedAt
      ? new Date(existing.synthesis.synthesizedAt)
      : new Date(jsonData.meta.synthesizedAt || 0);

    // Also merge if Firestore has fields the JSON doesn't
    const hasBBB = fd.bbb && !existing.bbb;
    const hasNewSynthesis = fd.reviewSynthesis?.aiSynthesizedAt;
    const hasNewScoring =
      fd.scores &&
      (!existing.scores ||
        fd.scores.last_scored_at !== existing.scores.last_scored_at);
    const isNewer = fsUpdated > jsonSynthAt;

    // ALSO merge if Firestore has REMOVED fields the JSON still has — without
    // this, a Pass 2 cleanup that deletes city_rank/decision in Firestore
    // leaves the stale values frozen in the JSON forever (the merge skips
    // these plumbers as "unchanged"). Found 2026-04-28.
    const hasStaleDecisionLayer =
      (existing.city_rank && !fd.city_rank) ||
      (existing.decision && !fd.decision);

    // A corrected address (e.g. an owner-requested update) must publish even
    // when nothing else on the listing changed.
    const hasAddressChange =
      !!fd.address?.full && fd.address.full !== existing.address;

    if (
      !hasAddressChange &&
      !isNewer &&
      !hasBBB &&
      !hasNewSynthesis &&
      !hasNewScoring &&
      !hasStaleDecisionLayer
    ) {
      unchanged++;
      continue;
    }

    // Merge Firestore enrichment into existing JSON entry
    const plumberReviews = reviewsByPlumber.get(doc.id) || [];
    mergeFirestoreData(existing, fd, plumberReviews);
    updated++;
    (fd.serviceCities || []).forEach((c) => affectedCities.add(c));

    const changes = [];
    if (fd.reviewSynthesis?.aiSynthesizedAt) changes.push("synthesis");
    if (fd.bbb) changes.push("bbb");
    if (fd.yelpRating) changes.push("yelp");
    console.log(`  ↻ ${fd.businessName} (${changes.join(", ") || "updated"})`);
  }

  console.log(
    `\nResults: ${updated} updated, ${added} added, ${unchanged} unchanged`,
  );
  console.log(
    `Affected cities: ${affectedCities.size > 0 ? [...affectedCities].join(", ") : "none"}`,
  );

  // Slug uniqueness backstop. The scheme (name-city-state-placeId6) is designed
  // to be collision-free, but this guards against a future scheme change or a
  // drift from the runtime twin (src/lib/business-slug.ts) silently
  // re-introducing the franchise collision bug. Fail loud — a duplicate slug
  // means getPlumberBySlug() would hide records and city cards would mis-link.
  const slugCounts = new Map();
  for (const p of plumbers) {
    if (!p.slug) continue;
    slugCounts.set(p.slug, (slugCounts.get(p.slug) || 0) + 1);
  }
  const dupeSlugs = [...slugCounts.entries()].filter(([, n]) => n > 1);
  if (dupeSlugs.length > 0) {
    const sample = dupeSlugs
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([slug, n]) => `${slug} (×${n})`)
      .join(", ");
    const message = `Slug collision detected: ${dupeSlugs.length} slug(s) map to >1 plumber. Sample: ${sample}`;
    logErrorCLI({
      entity: "export-slug-collision",
      severity: "error",
      message,
    });
    throw new Error(message);
  }

  // Update meta
  jsonData.meta.synthesizedAt = new Date().toISOString();
  jsonData.meta.totalPlumbers = plumbers.length;
  jsonData.plumbers = plumbers;

  if (dryRun) {
    prepareJsonArtifact(JSON_PATH, jsonData);
    console.log(
      "\n[DRY RUN] Export fits the size limit; would write changes to plumbers-synthesized.json",
    );
    return { updated, added, affectedCities: [...affectedCities] };
  }

  // Always write — this is the SOLE writer to plumbers-synthesized.json.
  // Even if Firestore had no newer data, the JSON may have been overwritten
  // by a scrape working file, so we always rewrite from Firestore truth.
  const businessArtifact = prepareJsonArtifact(JSON_PATH, jsonData);

  // Generate leaderboard (derived from the same data)
  const LEADERBOARD_PATH = path.join(
    path.dirname(JSON_PATH),
    "leaderboard.json",
  );
  const ranked = plumbers
    .filter((p) => p.synthesis?.score)
    .sort((a, b) => b.synthesis.score - a.synthesis.score)
    .map((p, i) => ({
      rank: i + 1,
      name: p.name || p.businessName,
      city: p.city,
      score: p.synthesis.score,
      trustLevel: p.synthesis.trustLevel,
      googleRating: p.googleRating,
      reviewCount: p.googleReviewCount,
      phone: p.phone,
      summary: p.synthesis.summary,
      bestFor: p.synthesis.bestFor || [],
      redFlags: p.synthesis.redFlags || [],
    }));
  const leaderboardArtifact = prepareJsonArtifact(LEADERBOARD_PATH, {
    generatedAt: new Date().toISOString(),
    totalRanked: ranked.length,
    plumbers: ranked,
  });
  // Validate both sizes before touching either destination. Retain every field.
  writeJsonArtifact(businessArtifact);
  writeJsonArtifact(leaderboardArtifact);
  console.log(
    `Wrote ${JSON_PATH} (${(businessArtifact.bytes / 1048576).toFixed(2)} MiB)`,
  );
  console.log(
    `Wrote ${LEADERBOARD_PATH} (${(leaderboardArtifact.bytes / 1048576).toFixed(2)} MiB)`,
  );

  // Git commit + push
  if (!noPush) {
    try {
      const root = path.join(__dirname, "..");
      execSync(
        "git add data/synthesized/plumbers-synthesized.json data/synthesized/leaderboard.json",
        { cwd: root, stdio: "pipe" },
      );

      const diff = execSync("git diff --cached --stat", {
        cwd: root,
        encoding: "utf-8",
      });
      if (!diff.trim()) {
        console.log("No git changes detected.");
      } else {
        const msg = `data: export Firestore enrichment (${updated} updated, ${added} added)`;
        execSync(`git commit -m "${msg}"`, { cwd: root, stdio: "pipe" });
        execSync("git push", { cwd: root, stdio: "pipe" });
        console.log(`Committed and pushed: "${msg}"`);
      }
    } catch (err) {
      console.error("Git commit/push failed:", err.message);
      // Non-fatal — data is still written locally
      logErrorCLI({
        entity: "git-push",
        severity: "warn",
        message: `Git commit/push failed during Firestore export: ${err.message}`,
        context: {
          stderr:
            err.stderr && err.stderr.toString
              ? err.stderr.toString()
              : undefined,
        },
      });
    }
  }

  // Log to pipelineRuns collection
  if (!dryRun) {
    try {
      const durationSeconds = Math.round(
        (Date.now() - startedAt.getTime()) / 1000,
      );
      await db.collection("pipelineRuns").add({
        script: "export-json",
        phase: "publish",
        startedAt: admin.firestore.Timestamp.fromDate(startedAt),
        completedAt: admin.firestore.Timestamp.now(),
        durationSeconds,
        status: "success",
        summary: {
          plumbersUpdated: updated,
          plumbersAdded: added,
          unchanged,
          citiesAffected: [...affectedCities],
          pushed: !noPush,
        },
        triggeredBy: process.env.GITHUB_ACTIONS ? "github-actions" : "manual",
      });
    } catch (e) {
      console.error("Failed to log pipelineRun:", e.message);
      logErrorCLI({
        entity: "pipeline-run",
        severity: "warn",
        message: `Failed to log pipelineRun for export-json: ${e.message}`,
      });
    }
  }

  return { updated, added, affectedCities: [...affectedCities] };
}

// ---------------------------------------------------------------------------
// Select top 15 reviews: 3 recent 5-star, 2 recent 1-2 star, fill with longest
// ---------------------------------------------------------------------------

function selectTopReviews(reviews, max = 15) {
  if (!reviews || reviews.length === 0) return [];

  const used = new Set();
  const selected = [];

  function formatReview(r) {
    return {
      author: r.author || "Anonymous",
      rating: r.rating || 0,
      text: r.text || "",
      time: r.date || "",
      relativeTime: "",
      source: r.source || "google",
    };
  }

  function pick(pool, count) {
    for (const r of pool) {
      if (selected.length >= max || count <= 0) break;
      const key = r.author + ":" + (r.text || "").slice(0, 50);
      if (used.has(key)) continue;
      used.add(key);
      selected.push(formatReview(r));
      count--;
    }
  }

  // Sort by date descending (newest first) — treat empty dates as oldest
  const byDate = [...reviews].sort((a, b) =>
    (b.date || "").localeCompare(a.date || ""),
  );

  // 1. Up to 3 most recent 5-star reviews
  pick(
    byDate.filter((r) => r.rating === 5),
    3,
  );

  // 2. Up to 2 most recent 1-2 star reviews
  pick(
    byDate.filter((r) => r.rating <= 2 && r.rating > 0),
    2,
  );

  // 3. Fill remaining slots with longest reviews (most detailed), any rating
  const remaining = max - selected.length;
  if (remaining > 0) {
    const byLength = [...reviews].sort(
      (a, b) => (b.text || "").length - (a.text || "").length,
    );
    pick(byLength, remaining);
  }

  return selected;
}

// ---------------------------------------------------------------------------
// Build a new JSON entry from Firestore data
// ---------------------------------------------------------------------------

function buildJsonEntry(fd, placeId, reviews) {
  return {
    placeId,
    name: fd.businessName,
    slug: businessProfileSlug({
      name: fd.businessName,
      city: fd.address?.city,
      state: fd.address?.state,
      placeId,
    }),
    phone: fd.phone || "",
    website: fd.website || null,
    address:
      fd.address?.full ||
      `${fd.address?.city || ""}, ${fd.address?.state || ""}`,
    city: fd.address?.city || "",
    state: fd.address?.state || "",
    region: fd.region || "",
    location:
      fd.address?.lat && fd.address?.lng
        ? { lat: fd.address.lat, lng: fd.address.lng }
        : null,
    googleRating: fd.googleRating || null,
    googleReviewCount: fd.googleReviewCount || 0,
    businessStatus: fd.businessStatus || "OPERATIONAL",
    types: ["plumber"],
    priceLevel: null,
    editorialSummary: null,
    reviews: selectTopReviews(reviews || []),
    is24Hour: fd.is24Hour || false,
    workingHours: fd.workingHours || null,
    scrapedAt:
      fd.updatedAt?.toDate?.()?.toISOString() || new Date().toISOString(),
    synthesis: buildSynthesis(fd),
    serviceCities: fd.serviceCities || [],
    ...(fd.bbb && { bbb: cleanBBB(fd.bbb) }),
    ...copyDecisionLayer(fd),
  };
}

// ---------------------------------------------------------------------------
// Merge Firestore enrichment fields into existing JSON entry
// ---------------------------------------------------------------------------

function mergeFirestoreData(existing, fd, reviews) {
  // Update Google rating if Firestore has fresher data
  if (fd.googleRating) existing.googleRating = fd.googleRating;
  if (fd.googleReviewCount) existing.googleReviewCount = fd.googleReviewCount;

  // Re-derive the canonical slug on every export. mergeFirestoreData is the
  // path taken for the ~5k EXISTING entries; without this they would keep
  // whatever slug they were first written with and a scheme change would only
  // reach newly-added plumbers. placeId is immutable (the doc key), so this is
  // stable across runs.
  existing.slug = businessProfileSlug({
    name: fd.businessName || existing.name,
    city: fd.address?.city ?? existing.city,
    state: fd.address?.state ?? existing.state,
    placeId: existing.placeId,
  });

  // Street address — Firestore is the source of truth, so corrections made
  // there must reach existing entries, not just newly-added ones.
  if (fd.address?.full) existing.address = fd.address.full;

  // serviceCities — always take Firestore's version if it exists
  if (fd.serviceCities && fd.serviceCities.length > 0) {
    existing.serviceCities = fd.serviceCities;
  }

  // Merge AI synthesis from Firestore if it exists
  if (
    fd.reviewSynthesis?.aiSynthesizedAt ||
    fd.reviewSynthesis?.synthesisVersion?.includes("outscraper")
  ) {
    existing.synthesis = buildSynthesis(fd);
  }

  // BBB data
  if (fd.bbb) {
    existing.bbb = cleanBBB(fd.bbb);
  }

  // Yelp aggregate ratings
  if (fd.yelpRating) existing.yelpRating = fd.yelpRating;
  if (fd.yelpReviewCount) existing.yelpReviewCount = fd.yelpReviewCount;

  // Top reviews from Firestore (replaces old 5-review Places API reviews)
  if (reviews && reviews.length > 0) {
    existing.reviews = selectTopReviews(reviews);
  }

  // Decision Layer pass-through (scores, city_rank, decision, evidence_quotes).
  // These are the only place these fields enter the committed JSON — keep the
  // single-writer invariant intact.
  Object.assign(existing, copyDecisionLayer(fd));

  // If Firestore has explicitly removed any decision-layer field, the JSON
  // must reflect that — otherwise stale ranks/verdicts persist forever after
  // a cleanup pass. (Found 2026-04-28: Pass 2 fix deleted city_rank+decision
  // for 410 no-review plumbers in Firestore, but copyDecisionLayer's
  // additive merge kept the old values in JSON, leaking back into the UI.)
  if (!fd.city_rank) delete existing.city_rank;
  if (!fd.decision) delete existing.decision;
  if (!Array.isArray(fd.evidence_quotes)) delete existing.evidence_quotes;

  // Update scrapedAt
  if (fd.updatedAt?.toDate) {
    existing.scrapedAt = fd.updatedAt.toDate().toISOString();
  }
}

// ---------------------------------------------------------------------------
// Decision Layer pass-through
// ---------------------------------------------------------------------------

function copyDecisionLayer(fd) {
  const out = {};
  if (fd.scores) out.scores = fd.scores;
  if (fd.city_rank) out.city_rank = fd.city_rank;
  if (fd.decision) out.decision = fd.decision;
  if (Array.isArray(fd.evidence_quotes))
    out.evidence_quotes = fd.evidence_quotes;
  return out;
}

// ---------------------------------------------------------------------------
// Convert Firestore reviewSynthesis → static JSON synthesis format
// ---------------------------------------------------------------------------

// Defensive coercion of strengths/weaknesses/redFlags to flat string[].
// Older Firestore writes (pre-2026-05-22) may contain the structured
// {text, supporting_review_ids[]} shape directly in reviewSynthesis.strengths
// — the render layer expects string[] and crashes during Next.js static
// generation with "a.toLowerCase is not a function" if it sees objects.
// This coercion is idempotent and safe whether the source is already strings.
function flattenClaimsForExport(arr) {
  if (!Array.isArray(arr)) return [];
  return arr
    .map((item) => {
      if (typeof item === "string") return item;
      if (item && typeof item === "object" && typeof item.text === "string")
        return item.text;
      return null;
    })
    .filter((s) => typeof s === "string" && s.length > 0);
}

function buildSynthesis(fd) {
  const rs = fd.reviewSynthesis;
  if (!rs) return fd.synthesis || null;

  return {
    score: fd.reliabilityScore || 0,
    trustLevel:
      fd.reliabilityScore >= 70
        ? "high"
        : fd.reliabilityScore >= 40
          ? "moderate"
          : "low",
    summary: rs.summary || "",
    strengths: flattenClaimsForExport(rs.strengths),
    weaknesses: flattenClaimsForExport(rs.weaknesses),
    bestFor: rs.bestFor || [],
    redFlags: flattenClaimsForExport(rs.redFlags),
    priceSignal: rs.pricingTier || "unknown",
    emergencyReadiness: rs.emergencyReadiness || "unknown",
    emergencyNotes: rs.emergencyNotes || "",
    topQuote: rs.topQuote || null,
    worstQuote: rs.worstQuote || null,
    // Structured-claim form (added 2026-05-22): each strength/weakness/red-flag
    // carries the review_ids that ground it. Only emit when populated — older
    // synthesis versions don't have these.
    ...(Array.isArray(rs.strengthsEvidence) &&
      rs.strengthsEvidence.length > 0 && {
        strengthsEvidence: rs.strengthsEvidence,
      }),
    ...(Array.isArray(rs.weaknessesEvidence) &&
      rs.weaknessesEvidence.length > 0 && {
        weaknessesEvidence: rs.weaknessesEvidence,
      }),
    ...(Array.isArray(rs.redFlagsEvidence) &&
      rs.redFlagsEvidence.length > 0 && {
        redFlagsEvidence: rs.redFlagsEvidence,
      }),
    ...(rs.platformDiscrepancy && {
      platformDiscrepancy: rs.platformDiscrepancy,
    }),
    ...(rs.servicesMentioned &&
      Object.keys(rs.servicesMentioned).length > 0 && {
        servicesMentioned: rs.servicesMentioned,
      }),
  };
}

// ---------------------------------------------------------------------------
// Clean BBB data for JSON (strip Firestore-specific fields)
// ---------------------------------------------------------------------------

function cleanBBB(bbb) {
  return {
    accredited: bbb.accredited || false,
    rating: bbb.rating || null,
    complaintsTotal: bbb.complaintsTotal ?? null,
    complaintsPast3Years: bbb.complaintsPast3Years ?? null,
    yearsInBusiness: bbb.yearsInBusiness ?? null,
    bbbUrl: bbb.bbbUrl || null,
  };
}

// ---------------------------------------------------------------------------
// Run
// ---------------------------------------------------------------------------

main()
  .then((result) => {
    // Output affected cities as JSON for callers to parse
    if (result.affectedCities.length > 0) {
      console.log(
        `\n__AFFECTED_CITIES__:${JSON.stringify(result.affectedCities)}`,
      );
    }
  })
  .catch((err) => {
    console.error("Fatal error:", err);
    logErrorCLI({
      entity: "export-fatal",
      severity: "error",
      message: `Fatal error in export-firestore-to-json: ${err.message || err}`,
      context: { stack: err && err.stack ? err.stack : undefined },
    });
    process.exit(1);
  });
