"use client";
import { useEffect, useState } from "react";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { FUNNEL_EVENTS } from "@/lib/funnel";
export default function FunnelDashboard() {
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [status, setStatus] = useState(
    db ? "Loading…" : "Firebase is not configured.",
  );
  useEffect(() => {
    if (!db) return;
    getDocs(
      query(
        collection(db, "plumberEngagement"),
        orderBy("createdAt", "desc"),
        limit(2000),
      ),
    )
      .then((result) => {
        setRows(
          result.docs
            .map((d) => d.data())
            .filter(
              (d) =>
                FUNNEL_EVENTS.includes(d.engagementType) &&
                d.source !== "internal-qa",
            ),
        );
        setStatus("Loaded");
      })
      .catch(() =>
        setStatus(
          "Could not load events. Check authentication and database access.",
        ),
      );
  }, []);
  const count = (event: string) =>
    rows.filter((r) => r.engagementType === event).length;
  const sources = [...new Set(rows.map((r) => String(r.source ?? "unknown")))];
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold">Recommendation funnel</h1>
      <p className="my-3">
        Event counts from the latest 2,000 engagement records, including older
        tracking types in the query limit. Counts are not unique visitors.
        Refresh this page to reload.
      </p>
      <p role="status">{status}</p>
      <table className="my-6 w-full text-left">
        <caption>Recorded interactions</caption>
        <thead>
          <tr>
            <th>Event</th>
            <th>Count</th>
          </tr>
        </thead>
        <tbody>
          {FUNNEL_EVENTS.map((e) => (
            <tr key={e}>
              <td>{e.replaceAll("_", " ")}</td>
              <td>{count(e)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className="text-xl font-bold">Acquisition sources</h2>
      <table className="my-4 w-full text-left">
        <thead>
          <tr>
            <th>Source</th>
            <th>Market visits</th>
            <th>Call intent</th>
            <th>Reported appointments</th>
          </tr>
        </thead>
        <tbody>
          {sources.map((source) => {
            const n = (e: string) =>
              rows.filter((r) => r.source === source && r.engagementType === e)
                .length;
            return (
              <tr key={source}>
                <td>{source}</td>
                <td>{n("market_visit")}</td>
                <td>{n("call_intent")}</td>
                <td>{n("contact_scheduled")}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p>
        Call clicks do not establish a connected call. Contact outcomes are
        optional, unverified reports. Events have no persistent visitor
        identifier and cannot be joined into individual conversion journeys.
        Acquisition uses a tagged source or external referring hostname,
        retained within the browser tab session. Later sessions may have a
        different source. No conversion rate is inferred from this limited event
        sample.
      </p>
    </main>
  );
}
