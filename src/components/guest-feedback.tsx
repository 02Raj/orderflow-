"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { getToken } from "@/lib/session";

interface Feedback {
  count: number;
  average: number | null;
  recent: { rating: number; comment: string | null; createdAt: string; orderNumber: number; tableNumber: number | null }[];
}

/** Private post-meal ratings for managers (last 30 days summary plus recent notes). */
export function GuestFeedback() {
  const [data, setData] = useState<Feedback | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const controller = new AbortController();
    void api<Feedback>("/reports/feedback", { token, signal: controller.signal }).then(setData).catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (!data || !data.recent.length) return null;
  return (
    <section aria-labelledby="feedback-heading" className="card mt-8 p-5">
      <h2 id="feedback-heading" className="display text-2xl">Guest feedback</h2>
      <p className="text-sm text-[var(--ink-soft)]">
        Last 30 days: {data.count} rating{data.count === 1 ? "" : "s"}{data.average != null ? `, average ${data.average.toFixed(1)}★` : ""}.
      </p>
      <ul className="mt-3 divide-y divide-[var(--rule)] text-sm">
        {data.recent.map((entry) => (
          <li key={`${entry.orderNumber}:${entry.createdAt}`} className="py-2">
            <span className={entry.rating <= 3 ? "font-semibold text-[var(--chili-dark)]" : ""}>{"★".repeat(entry.rating)}</span>
            <span className="ml-2 text-xs text-[var(--ink-soft)]">
              #{entry.orderNumber}{entry.tableNumber != null ? ` · Table ${entry.tableNumber}` : " · Pickup"} · {new Date(entry.createdAt).toLocaleDateString()}
            </span>
            {entry.comment ? <p className="mt-1">{entry.comment}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
