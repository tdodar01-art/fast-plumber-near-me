import { NextRequest, NextResponse } from "next/server";
import { addDoc, collection, Timestamp } from "firebase/firestore";
import { db, isConfigured } from "@/lib/firebase";
import { SITE_ORIGIN, SITE_ORIGIN_APEX } from "@/config/plumbing-routes";
import { FUNNEL_EVENTS } from "@/lib/funnel";
import { checkOrigin, checkRateLimit } from "@/lib/rate-limit";
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (
    process.env.NODE_ENV !== "development" &&
    origin &&
    origin !== SITE_ORIGIN &&
    origin !== SITE_ORIGIN_APEX
  )
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const blocked = checkOrigin(request) ?? checkRateLimit(request);
  if (blocked) return blocked;
  if (!isConfigured || !db)
    return NextResponse.json({ error: "Unavailable" }, { status: 503 });
  try {
    if (Number(request.headers.get("content-length")) > 2048)
      return NextResponse.json({ error: "Too large" }, { status: 413 });
    const text = await request.text();
    if (text.length > 2048)
      return NextResponse.json({ error: "Too large" }, { status: 413 });
    const d = JSON.parse(text);
    if (
      !FUNNEL_EVENTS.includes(d.event) ||
      typeof d.market !== "string" ||
      !/^[a-z]{2}\/[a-z0-9-]{1,80}$/.test(d.market) ||
      (d.job !== undefined &&
        (typeof d.job !== "string" || !/^[a-z-]{1,30}$/.test(d.job))) ||
      (d.count !== undefined &&
        (!Number.isInteger(d.count) || d.count < 0 || d.count > 3)) ||
      (d.businessId !== undefined &&
        (typeof d.businessId !== "string" ||
          !/^[a-zA-Z0-9_-]{1,100}$/.test(d.businessId)))
    ) {
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    }
    await addDoc(collection(db, "plumberEngagement"), {
      schemaVersion: 1,
      engagementType: d.event,
      market: d.market,
      job: d.job ?? "any",
      resultCount: d.count ?? null,
      plumberId: d.businessId ?? "",
      source:
        typeof d.source === "string" && /^[a-zA-Z0-9._-]{1,100}$/.test(d.source)
          ? d.source
          : "unknown",
      selfReported: d.event.startsWith("contact_"),
      createdAt: Timestamp.now(),
    });
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json(
      { error: "Unable to record event" },
      { status: 500 },
    );
  }
}
