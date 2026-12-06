"use client";

import { useState } from "react";
import { ApiError, api } from "@/lib/api";

/** One-tap "call staff" / "request bill" for QR table guests. The server limits how often a table can ask. */
export function GuestAssist({ path, compact = false }: { path: string; compact?: boolean }) {
  const [state, setState] = useState<"" | "sending" | "waiter" | "bill" | "error" | "wait">("");

  async function ask(kind: "waiter" | "bill") {
    if (state === "sending") return;
    setState("sending");
    try {
      await api(`${path}/assistance`, { method: "POST", json: { kind }, signal: AbortSignal.timeout(8000) });
      setState(kind);
    } catch (error) {
      setState(error instanceof ApiError && error.status === 429 ? "wait" : "error");
    }
  }

  const message = state === "waiter" ? "A team member is on the way."
    : state === "bill" ? "Your bill has been requested."
      : state === "wait" ? "Staff have already been alerted. They'll be with you shortly."
        : state === "error" ? "Couldn't reach staff. Please wave a team member over." : "";
  const button = "min-h-10 rounded-full border border-[var(--rule)] bg-white px-3 text-sm disabled:opacity-60";
  return (
    <div className={compact ? "mt-3" : "mt-6"}>
      <div className={`flex flex-wrap gap-2 ${compact ? "" : "justify-center"}`}>
        <button type="button" className={button} disabled={state === "sending"} onClick={() => void ask("waiter")}>Call staff</button>
        <button type="button" className={button} disabled={state === "sending"} onClick={() => void ask("bill")}>Request bill</button>
      </div>
      {message ? <p role="status" className="mt-2 text-sm text-[var(--ink-soft)]">{message}</p> : null}
    </div>
  );
}
