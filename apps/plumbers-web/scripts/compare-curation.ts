/** Same-data, same-clock rule audit. No Firestore or data writes. Run from app root. */
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import ts from "typescript";
import { getMarkets, getMarketPlumbers } from "../src/lib/markets";
import { shortlistData, shortlistDataAt } from "../src/lib/shortlist-data";
import { selectShortlist } from "../src/lib/shortlist";
const date = process.argv[2] ?? "2026-12-22";
const now = Date.parse(`${date}T12:00:00Z`);
if (!Number.isFinite(now)) throw new Error("Invalid as-of date");
const req = createRequire(path.resolve("src/lib/shortlist-data.ts"));
function historical(revision: string) {
  const source = execFileSync("git", ["show", `${revision}:apps/plumbers-web/src/lib/shortlist-data.ts`], { encoding: "utf8" }).replaceAll("Date.now()", String(now));
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const m = { exports: {} as { shortlistData: typeof shortlistData } };
  const historicalRequire = (id: string) => {
    if (id !== "./review-signals") return req(id);
    const signalSource = execFileSync("git", ["show", `${revision}:apps/plumbers-web/src/lib/review-signals.ts`], { encoding: "utf8" });
    const signalOutput = ts.transpileModule(signalSource, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    const signalModule = { exports: {} };
    new Function("require", "module", "exports", signalOutput)(req, signalModule, signalModule.exports);
    return signalModule.exports;
  };
  new Function("require", "module", "exports", output)(historicalRequire, m, m.exports);
  return m.exports.shortlistData;
}
const rules = [
  ["Original launch b4054d8", historical("b4054d8")],
  ["Current production d1a7e9b", historical("d1a7e9b")],
  ["Preserved local batch a38c819", historical("a38c819")],
  ["Release candidate", (p: Parameters<typeof shortlistData>[0]) => shortlistDataAt(p, now)],
] as const;
const rows = getMarkets().map(m => { const data = getMarketPlumbers(m); return { key: `${m.st}/${m.slug}`, data, picks: rules.map(([, f]) => selectShortlist(data.map(p => f(p)), "any", false)) }; });
console.log(`# Curation impact — as of ${date}\n\nSame committed dataset, ${rows.length} market definitions, noon UTC frozen clock. General suggestions only. This measures rule effects, not traffic or all good businesses.\n\n| Rule | Markets | Unique suggested businesses |\n| --- | ---: | ---: |`);
rules.forEach(([label], i) => console.log(`| ${label} | ${rows.filter(r => r.picks[i].length).length} | ${new Set(rows.flatMap(r => r.picks[i].map(p => p.id))).size} |`));
console.log("\n## Per-market impact\n\n| Market | Production suggestions | Release suggestions |\n| --- | --- | --- |");
for (const r of rows.filter(r => r.picks[1].length || r.picks[3].length)) console.log(`| ${r.key} | ${r.picks[1].map(p => p.name).join("; ") || "None"} | ${r.picks[3].map(p => p.name).join("; ") || "None"} |`);
console.log("\n## Supporting excerpts for retained businesses\n\nFor editorial inspection, not a proposed review feed. Source attribution is inherited from existing records; authenticity is not established.\n");
const seen = new Set<string>();
for (const r of rows) for (const p of r.picks[3]) {
  if (seen.has(p.id)) continue; seen.add(p.id);
  console.log(`### ${p.name}\n\n${p.fairDealing.join(" ")}\n`);
  for (const q of r.data.find(d => d.placeId === p.id)?.evidence_quotes ?? []) console.log(`- ${q.review_id || "missing-id"} · ${q.source} · ${q.published_at}: ${q.quote.replace(/\s+/g, " ")}`);
}
console.log("\n## Limits\n\nAn unsupported excerpt can reflect sparse export selection, not a false summary or bad company. Differently named reviewers are not verified distinct people. National directory records and URLs remain available. Review-first curation needs relevant source passages; interviews are optional. No paid ingestion or production data changes were performed.\n");
