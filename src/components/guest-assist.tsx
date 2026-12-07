"use client";

import { useGuestLanguage } from "@/components/guest-language";
import { useState } from "react";
import { ApiError, api } from "@/lib/api";

/** One-tap "call staff" / "request bill" for QR table guests. The server limits how often a table can ask. */
export function GuestAssist({ path, compact = false }: { path: string; compact?: boolean }) {
  const { t } = useGuestLanguage();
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

  const message = state === "waiter" ? t("staffComing")
    : state === "bill" ? t("billRequested")
      : state === "wait" ? t("staffAlerted")
        : state === "error" ? t("staffUnavailable") : "";
  const button = "min-h-10 rounded-full border border-[var(--rule)] bg-white px-3 text-sm disabled:opacity-60";
  return (
    <div className={compact ? "mt-3" : "mt-6"}>
      <div className={`flex flex-wrap gap-2 ${compact ? "" : "justify-center"}`}>
        <button type="button" className={button} disabled={state === "sending"} onClick={() => void ask("waiter")}>{t("callStaff")}</button>
        <button type="button" className={button} disabled={state === "sending"} onClick={() => void ask("bill")}>{t("requestBill")}</button>
      </div>
      {message ? <p role="status" className="mt-2 text-sm text-[var(--ink-soft)]">{message}</p> : null}
    </div>
  );
}
