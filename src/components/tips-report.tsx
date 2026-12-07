"use client";

import { useEffect, useState } from "react";
import { api, formatMoney } from "@/lib/api";
import { formatPaymentMethodLabel } from "@/lib/payment-methods";
import { getToken } from "@/lib/session";

interface TipsData {
  from: string;
  to: string;
  currency: string;
  locale: string;
  rows: { date: string; staff: string; method: string; tipMinor: number; payments: number }[];
  byStaff: { staffId: string | null; staff: string; tipMinor: number }[];
  totalMinor: number;
}

const csvCell = (value: string | number) => {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

function downloadCsv(report: TipsData) {
  const lines = [
    ["Date", "Staff member", "Payment method", `Tips (${report.currency})`, "Payments with a tip"],
    ...report.rows.map((row) => [row.date, row.staff, formatPaymentMethodLabel(row.method), (row.tipMinor / 100).toFixed(2), row.payments]),
    [],
    ["Total", "", "", (report.totalMinor / 100).toFixed(2), ""],
  ];
  const blob = new Blob([`﻿${lines.map((line) => line.map(csvCell).join(",")).join("\r\n")}\r\n`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `tips-${report.from}-to-${report.to}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

/** Tip record per staff member, with a CSV export owners can keep (UK law: 3 years). */
export function TipsReport() {
  const [range, setRange] = useState({ from: "", to: "" });
  const [report, setReport] = useState<TipsData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const controller = new AbortController();
    const query = new URLSearchParams();
    if (range.from) query.set("from", range.from);
    if (range.to) query.set("to", range.to);
    void api<TipsData>(`/reports/tips?${query}`, { token, signal: controller.signal })
      .then((data) => { setReport(data); setError(""); })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Could not load tips");
      });
    return () => controller.abort();
  }, [range]);

  const money = (minor: number) => (report ? formatMoney(minor, report.currency, report.locale) : "");
  const from = range.from || report?.from || "";
  const to = range.to || report?.to || "";

  return (
    <section className="card p-5" aria-labelledby="tips-record-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="tips-record-heading" className="display text-xl">Tips record</h2>
          <p className="mt-1 max-w-xl text-sm text-[var(--ink-soft)]">
            Tips taken by each staff member. Download the CSV each month and keep it with your written tipping policy (UK employers must keep tip records for 3 years).
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2 text-sm">
          <label>From<input type="date" className="field mt-1" value={from} max={to || undefined} onChange={(e) => setRange({ from: e.target.value, to })} /></label>
          <label>To<input type="date" className="field mt-1" value={to} min={from || undefined} onChange={(e) => setRange({ from, to: e.target.value })} /></label>
          <button type="button" className="btn btn-ghost" disabled={!report || report.rows.length === 0} onClick={() => report && downloadCsv(report)}>
            Download CSV
          </button>
        </div>
      </div>
      {error ? <p className="mt-3 text-sm text-[var(--chili)]">{error}</p> : null}
      {report && report.byStaff.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--ink-soft)]">No tips recorded in this range.</p>
      ) : null}
      {report && report.byStaff.length > 0 ? (
        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="border-b border-[var(--rule)] text-left text-[var(--ink-soft)]">
              <th className="py-2 font-medium">Staff member</th>
              <th className="py-2 text-right font-medium">Tips</th>
            </tr>
          </thead>
          <tbody>
            {report.byStaff.map((row) => (
              <tr key={row.staffId ?? "none"} className="border-b border-[var(--rule)]">
                <td className="py-2">{row.staff}</td>
                <td className="py-2 text-right tabular-nums">{money(row.tipMinor)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" className="py-2 text-left">Total</th>
              <td className="py-2 text-right font-semibold tabular-nums">{money(report.totalMinor)}</td>
            </tr>
          </tfoot>
        </table>
      ) : null}
    </section>
  );
}
