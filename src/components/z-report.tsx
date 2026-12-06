"use client";

import { FormEvent, useEffect, useState } from "react";
import { api, formatMoney } from "@/lib/api";
import { formatPaymentMethodLabel } from "@/lib/payment-methods";
import { getToken } from "@/lib/session";

interface ZReportData {
  businessDate: string;
  currency: string;
  locale: string;
  taxLabel: string;
  orderCount: number;
  grossMinor: number;
  netMinor: number;
  taxMinor: number;
  serviceChargeMinor: number;
  municipalityFeeMinor: number;
  discounts: { count: number; amountMinor: number; comps: number };
  cancellations: { status: string; count: number; amountMinor: number }[];
  payments: { method: string; netMinor: number; tipsMinor: number; reversedMinor: number }[];
  tipsMinor: number;
  takenMinor: number;
  cashDrawer: {
    openingFloatMinor: number;
    countedCashMinor: number | null;
    expectedCashMinor: number;
    varianceMinor: number | null;
    note: string | null;
  };
}

/** End-of-day Z-report with cash drawer reconciliation and an 80mm printable summary. */
export function ZReport() {
  const [date, setDate] = useState("");
  const [report, setReport] = useState<ZReportData | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const controller = new AbortController();
    void api<ZReportData>(`/reports/z${date ? `?date=${date}` : ""}`, { token, signal: controller.signal })
      .then((next) => { setReport(next); setError(""); })
      .catch(() => { if (!controller.signal.aborted) setError("Could not load the Z-report."); });
    return () => controller.abort();
  }, [date]);

  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done, { once: true });
    const timer = window.setTimeout(() => window.print(), 80);
    return () => { window.clearTimeout(timer); window.removeEventListener("afterprint", done); };
  }, [printing]);

  async function saveCount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = getToken();
    if (!token || !report || busy) return;
    const form = new FormData(event.currentTarget);
    const minor = (name: string) => Math.round(Number(form.get(name) || 0) * 100);
    setBusy(true);
    setError("");
    try {
      setReport(await api<ZReportData>("/reports/z/cash", {
        method: "PUT", token,
        json: {
          date: report.businessDate,
          openingFloatMinor: minor("float"),
          countedCashMinor: form.get("counted") === "" ? null : minor("counted"),
          note: form.get("note"),
        },
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the cash count.");
    } finally {
      setBusy(false);
    }
  }

  if (!report) return error ? <p role="alert" className="mt-8 text-sm">{error}</p> : null;
  const money = (minor: number) => formatMoney(minor, report.currency, report.locale);
  const drawer = report.cashDrawer;
  const lines: [string, string][] = [
    ["Orders", String(report.orderCount)],
    ["Net sales", money(report.netMinor)],
    ...(report.serviceChargeMinor ? [["Service charge", money(report.serviceChargeMinor)] as [string, string]] : []),
    ...(report.municipalityFeeMinor ? [["Municipality fee", money(report.municipalityFeeMinor)] as [string, string]] : []),
    [report.taxLabel, money(report.taxMinor)],
    ["Gross sales", money(report.grossMinor)],
    [`Discounts (${report.discounts.count}${report.discounts.comps ? `, ${report.discounts.comps} comped` : ""})`, `−${money(report.discounts.amountMinor)}`],
    ...report.cancellations.map((row) => [`${row.status === "void" ? "Voids" : "Cancelled"} (${row.count})`, money(row.amountMinor)] as [string, string]),
  ];

  return (
    <section aria-labelledby="z-report-heading" className="card mt-8 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="z-report-heading" className="display text-2xl">End of day (Z-report)</h2>
          <p className="text-sm text-[var(--ink-soft)]">Business date {report.businessDate}. Payments count on the day they were recorded.</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">Date
            <input type="date" className="field mt-1" value={date || report.businessDate} onChange={(event) => setDate(event.target.value)} />
          </label>
          <button type="button" className="btn btn-ink" onClick={() => setPrinting(true)}>Print Z-report</button>
        </div>
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <dl className="space-y-1 text-sm">
          {lines.map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd>{value}</dd></div>)}
          <div className="border-t border-[var(--rule)] pt-2 font-semibold">Payments</div>
          {report.payments.map((row) => (
            <div key={row.method} className="flex justify-between gap-3">
              <dt>{formatPaymentMethodLabel(row.method)}{row.reversedMinor ? ` (−${money(row.reversedMinor)} reversed)` : ""}</dt>
              <dd>{money(row.netMinor)}{row.tipsMinor ? ` + ${money(row.tipsMinor)} tips` : ""}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 font-semibold"><dt>Taken</dt><dd>{money(report.takenMinor)}</dd></div>
          <div className="flex justify-between gap-3"><dt>Tips total</dt><dd>{money(report.tipsMinor)}</dd></div>
        </dl>
        <form className="space-y-3" onSubmit={saveCount} key={`${report.businessDate}:${drawer.openingFloatMinor}:${drawer.countedCashMinor}`}>
          <h3 className="font-semibold">Cash drawer</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">Opening float
              <input name="float" type="number" min={0} step="0.01" className="field mt-1" defaultValue={drawer.openingFloatMinor / 100} />
            </label>
            <label className="block text-sm">Counted cash
              <input name="counted" type="number" min={0} step="0.01" className="field mt-1" placeholder="Count at close"
                defaultValue={drawer.countedCashMinor == null ? "" : drawer.countedCashMinor / 100} />
            </label>
          </div>
          <input name="note" maxLength={200} className="field" placeholder="Note (optional)" defaultValue={drawer.note ?? ""} aria-label="Cash count note" />
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between"><dt>Expected cash</dt><dd>{money(drawer.expectedCashMinor)}</dd></div>
            {drawer.varianceMinor != null ? (
              <div className={`flex justify-between font-semibold ${drawer.varianceMinor === 0 ? "" : "text-[var(--chili-dark)]"}`}>
                <dt>{drawer.varianceMinor === 0 ? "Balanced" : drawer.varianceMinor > 0 ? "Over" : "Short"}</dt>
                <dd>{money(Math.abs(drawer.varianceMinor))}</dd>
              </div>
            ) : null}
          </dl>
          {error ? <p role="alert" className="text-sm text-[var(--chili-dark)]">{error}</p> : null}
          <button className="btn btn-ink" disabled={busy}>{busy ? "Saving…" : "Save cash count"}</button>
        </form>
      </div>
      {printing ? (
        <section className="thermal-print-sheet" aria-hidden="true">
          <header className="thermal-center"><h1>Z-REPORT</h1><p>{report.businessDate}</p></header>
          <div className="thermal-rule" />
          {lines.map(([label, value]) => <div key={label} className="thermal-total"><span>{label}</span><span>{value}</span></div>)}
          <div className="thermal-rule" />
          {report.payments.map((row) => (
            <div key={row.method} className="thermal-total"><span>{formatPaymentMethodLabel(row.method)}</span><span>{money(row.netMinor)}</span></div>
          ))}
          <div className="thermal-total"><span>Tips</span><span>{money(report.tipsMinor)}</span></div>
          <div className="thermal-rule" />
          <div className="thermal-total"><span>Opening float</span><span>{money(drawer.openingFloatMinor)}</span></div>
          <div className="thermal-total"><span>Expected cash</span><span>{money(drawer.expectedCashMinor)}</span></div>
          {drawer.countedCashMinor != null ? <div className="thermal-total"><span>Counted cash</span><span>{money(drawer.countedCashMinor)}</span></div> : null}
          {drawer.varianceMinor != null ? <div className="thermal-total thermal-large"><strong>Variance</strong><strong>{money(drawer.varianceMinor)}</strong></div> : null}
          <p className="thermal-center thermal-footer">Printed {new Date().toLocaleString(report.locale)}</p>
        </section>
      ) : null}
    </section>
  );
}
