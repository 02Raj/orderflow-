"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, formatMoney } from "@/lib/api";
import { getToken } from "@/lib/session";

interface TableStatus {
  id: string;
  tableNumber: number;
  label: string | null;
  assistanceKind: "waiter" | "bill" | null;
  sessionId: string | null;
  balanceMinor: number;
  openTickets: number;
  awaitingKitchen: number;
  readyTickets: number;
}

const STYLES = {
  bill: { label: "Bill requested", card: "border-[var(--chili)] bg-[#fbe9e5]", dot: "bg-[var(--chili)]" },
  waiter: { label: "Needs staff", card: "border-[var(--chili)] bg-[#fbe9e5]", dot: "bg-[var(--chili)]" },
  kitchen: { label: "Awaiting kitchen", card: "border-[#d8b45a] bg-[#fff4d6]", dot: "bg-[#c08a12]" },
  open: { label: "Occupied · open bill", card: "border-[var(--ink)] bg-white", dot: "bg-[var(--ink)]" },
  free: { label: "Available", card: "border-[var(--rule)] bg-[color-mix(in_srgb,var(--sage)_10%,white)]", dot: "bg-[var(--sage)]" },
} as const;

function statusOf(table: TableStatus): keyof typeof STYLES {
  if (table.assistanceKind) return table.assistanceKind;
  if (!table.sessionId) return "free";
  return table.openTickets > table.readyTickets ? "kitchen" : "open";
}

/** Live colour-coded table cards for the floor. `refreshKey` changes whenever the order stream updates. */
export function TableGrid({ refreshKey, currency, locale }: { refreshKey: unknown; currency: string; locale: string }) {
  const [tables, setTables] = useState<TableStatus[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const controller = new AbortController();
    function check() {
      void api<TableStatus[]>("/tables/status", { token, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) })
        .then((next) => { if (!controller.signal.aborted) { setTables(next); setError(""); } })
        .catch(() => { if (!controller.signal.aborted) setError("Table status is delayed."); });
    }
    check();
    const interval = window.setInterval(check, 10_000);
    return () => { controller.abort(); window.clearInterval(interval); };
  }, [refreshKey]);

  async function clear(id: string) {
    const token = getToken();
    if (!token) return;
    setTables((current) => current?.map((table) => table.id === id ? { ...table, assistanceKind: null } : table) ?? null);
    await api(`/tables/${id}/assistance`, { method: "DELETE", token }).catch(() => setError("Could not clear the request. It will refresh shortly."));
  }

  if (!tables?.length) return error ? <p role="status" className="mt-6 text-sm">{error}</p> : null;
  const money = (minor: number) => formatMoney(minor, currency, locale);
  return (
    <section aria-labelledby="table-grid-heading" className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="table-grid-heading" className="display text-2xl">Tables</h2>
        <ul className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--ink-soft)]" aria-label="Legend">
          {(["free", "open", "kitchen", "bill"] as const).map((key) => (
            <li key={key} className="flex items-center gap-1"><span className={`h-2 w-2 rounded-full ${STYLES[key].dot}`} />{STYLES[key].label}</li>
          ))}
        </ul>
      </div>
      {error ? <p role="status" className="mt-1 text-xs">{error}</p> : null}
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {tables.map((table) => {
          const key = statusOf(table);
          const style = STYLES[key];
          return (
            <li key={table.id} className={`flex min-h-28 flex-col justify-between rounded-2xl border-2 p-3 ${style.card}`}>
              <div>
                <p className="flex items-center justify-between gap-2">
                  <strong className="text-lg">T{table.tableNumber}</strong>
                  {table.sessionId && table.balanceMinor > 0 ? <span className="text-sm">{money(table.balanceMinor)}</span> : null}
                </p>
                {table.label ? <p className="truncate text-xs text-[var(--ink-soft)]">{table.label}</p> : null}
                <p className={`mt-1 text-xs font-semibold ${key === "bill" || key === "waiter" ? "text-[var(--chili-dark)]" : ""}`} role={key === "bill" || key === "waiter" ? "alert" : undefined}>
                  {style.label}{key === "kitchen" && table.awaitingKitchen ? ` · ${table.awaitingKitchen} new` : ""}
                </p>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">
                <Link className="underline" href={`/app/take-order?table=${table.id}`}>Take order</Link>
                {table.sessionId ? <Link className="underline" href="/app/orders">Settle bill</Link> : null}
                {table.assistanceKind ? <button type="button" className="min-h-6 underline" onClick={() => void clear(table.id)}>Done</button> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
