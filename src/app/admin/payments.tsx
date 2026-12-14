"use client";

import { type FormEvent, Fragment, useEffect, useRef, useState } from "react";

type Level = "info" | "warn" | "error";
type PaymentLog = {
  id: string; createdAt: string; provider: string; level: Level; event: string; outcome: string | null;
  venueId: string | null; venueName: string | null; eventId: string | null; paymentId: string | null;
  subscriptionId: string | null; customerEmail: string | null; amount: number | null; currency: string | null;
  errorCode: string | null; errorMessage: string | null; detail: unknown;
};
type Summary = {
  events24h: number; errors24h: number; failedPayments7d: number; succeededPayments7d: number;
  checkoutErrors7d: number; webhookRejected24h: number; lastWebhookAt: string | null;
};
type PaymentLogPage = { summary: Summary; rows: PaymentLog[]; page: number; hasNext: boolean; mode: string; generatedAt: string };

class RequestError extends Error { constructor(message: string, readonly status: number) { super(message); } }

const LEVELS: [string, string][] = [["", "All levels"], ["error", "Errors"], ["warn", "Warnings"], ["info", "Info"]];
const KINDS: [string, string][] = [["", "All events"], ["payment", "Payments"], ["subscription", "Subscriptions"], ["checkout", "Checkout"], ["webhook", "Rejected webhooks"], ["portal", "Billing portal"], ["refund", "Refunds"], ["dispute", "Disputes"]];
const LEVEL_STYLE: Record<Level, string> = {
  error: "bg-red-50 text-red-700 ring-red-600/20",
  warn: "bg-amber-50 text-amber-700 ring-amber-600/20",
  info: "bg-slate-50 text-slate-600 ring-slate-500/20",
};

function money(amount: number | null, currency: string | null) {
  if (amount === null || !currency) return null;
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(amount / 100); } catch { return `${amount / 100} ${currency}`; }
}
function when(date: string) { return new Date(date).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" }); }

export function PaymentLogsWorkspace({ onSignedOut }: { onSignedOut: () => void }) {
  const [data, setData] = useState<PaymentLogPage | null>(null);
  const [level, setLevel] = useState("");
  const [kind, setKind] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const signedOut = useRef(onSignedOut);
  useEffect(() => { signedOut.current = onSignedOut; }, [onSignedOut]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ level, kind, q: query, page: String(page) });
    fetch(`/api/admin/payments?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new RequestError(body.message ?? "Could not load payment logs.", response.status);
        return body as PaymentLogPage;
      })
      .then((result) => { if (!controller.signal.aborted) { setData(result); setError(""); } })
      .catch((failure: unknown) => {
        if (controller.signal.aborted) return;
        if (failure instanceof RequestError && failure.status === 401) signedOut.current();
        else setError(failure instanceof Error ? failure.message : "Could not load payment logs.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [level, kind, query, page, refresh]);

  function apply(next: () => void) { next(); setPage(1); setLoading(true); }
  function submit(event: FormEvent) { event.preventDefault(); apply(() => setQuery(search.trim())); }

  if (!data) return error ? <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div> : <div className="h-64 animate-pulse rounded-2xl bg-slate-200"/>;
  const s = data.summary;
  const cards = [
    { label: "Errors (24h)", value: s.errors24h, tone: s.errors24h ? "text-red-600" : "text-slate-900", note: `${s.events24h} events in 24h`, onClick: () => apply(() => { setLevel("error"); setKind(""); }) },
    { label: "Failed payments (7d)", value: s.failedPayments7d, tone: s.failedPayments7d ? "text-red-600" : "text-slate-900", note: `${s.succeededPayments7d} succeeded`, onClick: () => apply(() => { setLevel("error"); setKind("payment"); }) },
    { label: "Checkout errors (7d)", value: s.checkoutErrors7d, tone: s.checkoutErrors7d ? "text-red-600" : "text-slate-900", note: "Could not open checkout", onClick: () => apply(() => { setLevel("error"); setKind("checkout"); }) },
    { label: "Rejected webhooks (24h)", value: s.webhookRejected24h, tone: s.webhookRejected24h ? "text-amber-600" : "text-slate-900", note: s.lastWebhookAt ? `Last webhook ${when(s.lastWebhookAt)}` : "No webhook received yet", onClick: () => apply(() => { setLevel(""); setKind("webhook"); }) },
  ];

  return <>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{cards.map((card) => <button key={card.label} onClick={card.onClick} className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><p className="text-sm font-semibold text-slate-500">{card.label}</p><p className={`mt-1 text-3xl font-bold tabular-nums ${card.tone}`}>{card.value}</p><p className="mt-2 text-xs text-slate-500">{card.note}</p></button>)}</section>

    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:p-6 lg:flex-row lg:items-center">
        <div><h2 className="font-bold">Payment logs</h2><p className="mt-1 text-sm text-slate-500">Every checkout, webhook and provider error. Mode: <strong className={data.mode === "live" ? "text-emerald-600" : "text-amber-600"}>{data.mode}</strong></p></div>
        <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Venue, email, payment or event ID" className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm outline-none focus:border-blue-500 sm:w-72"/>
          <select value={level} onChange={(e) => apply(() => setLevel(e.target.value))} className="h-10 rounded-xl border border-slate-200 px-3 text-sm">{LEVELS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <select value={kind} onChange={(e) => apply(() => setKind(e.target.value))} className="h-10 rounded-xl border border-slate-200 px-3 text-sm">{KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
          <button className="h-10 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">Search</button>
          <button type="button" onClick={() => { setLoading(true); setRefresh((value) => value + 1); }} className="h-10 rounded-xl border border-slate-200 px-3 text-sm font-semibold text-slate-600">Refresh</button>
        </form>
      </div>
      {error && <div role="alert" className="border-b border-red-100 bg-red-50 px-6 py-3 text-sm text-red-700">{error}</div>}
      <div className="relative overflow-x-auto">
        {loading && <div className="absolute inset-x-0 top-0 h-0.5 animate-pulse bg-blue-500"/>}
        {!data.rows.length ? <div className="grid min-h-48 place-items-center text-sm text-slate-500">No payment events match these filters.</div> :
          <table className="w-full min-w-[1000px] text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-6 py-3">Time</th><th className="px-4 py-3">Level</th><th className="px-4 py-3">Event</th><th className="px-4 py-3">Venue / customer</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Error</th><th className="px-6 py-3 text-right">Trace</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{data.rows.map((log) => <Fragment key={log.id}>
              <tr className={`text-sm ${log.level === "error" ? "bg-red-50/40" : ""} hover:bg-slate-50`}>
                <td className="whitespace-nowrap px-6 py-3 text-slate-600">{when(log.createdAt)}</td>
                <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold uppercase ring-1 ring-inset ${LEVEL_STYLE[log.level]}`}>{log.level}</span></td>
                <td className="px-4 py-3"><p className="font-mono text-xs font-semibold">{log.event}</p><p className="text-xs text-slate-400">{log.outcome ?? "—"} · {log.provider}</p></td>
                <td className="px-4 py-3"><p className="font-semibold">{log.venueName ?? (log.venueId ? "Deleted venue" : "Unknown venue")}</p><p className="text-xs text-slate-400">{log.customerEmail ?? ""}</p></td>
                <td className="px-4 py-3 tabular-nums">{money(log.amount, log.currency) ?? "—"}</td>
                <td className="max-w-sm px-4 py-3">{log.errorCode || log.errorMessage ? <><p className="font-mono text-xs font-semibold text-red-700">{log.errorCode}</p><p className="line-clamp-2 text-xs text-red-600">{log.errorMessage}</p></> : <span className="text-slate-300">—</span>}</td>
                <td className="px-6 py-3 text-right"><button onClick={() => setOpen(open === log.id ? null : log.id)} aria-expanded={open === log.id} className="rounded-lg border px-2.5 py-1.5 text-xs font-semibold">{open === log.id ? "Hide" : "Details"}</button></td>
              </tr>
              {open === log.id && <tr><td colSpan={7} className="bg-slate-50 px-6 py-4">
                <dl className="grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  {([["Webhook ID", log.eventId], ["Payment ID", log.paymentId], ["Subscription ID", log.subscriptionId], ["Venue ID", log.venueId]] as const).map(([label, value]) => <div key={label}><dt className="font-semibold text-slate-500">{label}</dt><dd className="break-all font-mono text-slate-800">{value ?? "—"}</dd></div>)}
                </dl>
                {log.errorMessage && <div className="mt-3"><p className="text-xs font-semibold text-slate-500">Full error</p><p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-red-50 p-3 font-mono text-xs text-red-800">{log.errorCode ? `${log.errorCode}: ` : ""}{log.errorMessage}</p></div>}
                <p className="mt-3 text-xs font-semibold text-slate-500">Raw detail</p>
                <pre className="mt-1 max-h-96 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{JSON.stringify(log.detail, null, 2)}</pre>
              </td></tr>}
            </Fragment>)}</tbody>
          </table>}
      </div>
      <div className="flex justify-between border-t border-slate-100 px-5 py-4"><p className="text-sm text-slate-500">Page <strong>{data.page}</strong></p><div className="flex gap-2"><button disabled={loading || page <= 1} onClick={() => { setPage(page - 1); setLoading(true); }} className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-40">Previous</button><button disabled={loading || !data.hasNext} onClick={() => { setPage(page + 1); setLoading(true); }} className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-40">Next</button></div></div>
    </section>
  </>;
}
