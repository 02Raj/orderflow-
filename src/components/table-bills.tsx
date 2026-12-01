"use client";

import { useCallback, useRef, useState } from "react";
import { api, formatMoney } from "@/lib/api";
import { resolvePaymentMethods } from "@/lib/payment-methods";
import { getToken } from "@/lib/session";
import { tableBillVersion } from "@/lib/table-bill";
import type { Order, Restaurant } from "@/lib/types";
import { ticketStatusLabel } from "@/lib/use-order-stream";
import { ThermalPrintSheet, type PrintableTicket } from "./thermal-print-sheet";

export function TableBills({ orders, restaurant, stale, refresh }: {
  orders: Order[];
  restaurant: Restaurant | null;
  stale: boolean;
  refresh: () => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<PrintableTicket | null>(null);
  const [printing, setPrinting] = useState<PrintableTicket | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reviewedVersion, setReviewedVersion] = useState("");
  const [splitPayment, setSplitPayment] = useState(false);
  const submitting = useRef(false);
  const finishPrinting = useCallback(() => setPrinting(null), []);
  const money = (amount: number) => formatMoney(amount, restaurant?.currency ?? "USD", restaurant?.locale);
  const paymentOptions = resolvePaymentMethods(restaurant?.paymentMethods, restaurant?.countryCode);
  const tables = new Map<string, Order[]>();
  const history = new Map<string, Order>();
  for (const order of orders) {
    if (!order.tableSessionId) continue;
    if (order.tableSessionClosedAt) {
      if (history.size < 12 && !history.has(order.tableSessionId)) history.set(order.tableSessionId, order);
      continue;
    }
    const tickets = tables.get(order.tableSessionId);
    if (tickets) tickets.push(order);
    else tables.set(order.tableSessionId, [order]);
  }

  const tickets = selected ? tables.get(selected) : undefined;
  const bill = tickets ? summarize(tickets) : null;
  const balance = bill ? bill.totalMinor - bill.paidMinor : 0;
  const currentVersion = tickets ? tableBillVersion(tickets) : "";
  const awaitingService = tickets?.some((order) => !["served", "cancelled", "void"].includes(order.status));

  async function closeBill(sessionId: string, bill: PrintableTicket, method: string | null, split: { method: string; amountMinor: number } | null) {
    const token = getToken();
    if (!token || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await api(`/orders/table-bills/${sessionId}/close`, {
        method: "POST", token, json: { method, split, version: reviewedVersion }, signal: AbortSignal.timeout(10000),
      });
      setReceipt({ ...bill, paidMinor: bill.totalMinor, settled: true });
    } catch (error) {
      setError(error instanceof Error && error.name !== "TimeoutError" && error.name !== "TypeError"
        ? error.message
        : "Could not confirm closure. Refresh the table status before taking another payment.");
    } finally {
      refresh();
      submitting.current = false;
      setBusy(false);
    }
  }

  async function viewClosedBill(id: string) {
    const token = getToken();
    if (!token || submitting.current) return;
    submitting.current = true;
    setError("");
    try {
      const tickets = await api<Order[]>(`/orders/table-bills/${id}`, { token, signal: AbortSignal.timeout(8000) });
      setReceipt({ ...summarize(tickets), settled: true });
      setSelected(id);
    } catch {
      setError("Could not load the closed bill. Check the connection and try again.");
    } finally {
      submitting.current = false;
    }
  }

  return <>
    {tables.size > 0 && <section className="mt-5" aria-label="Open tables">
      <h2 className="mb-2 text-sm font-semibold">Open tables</h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {[...tables].map(([id, tickets]) => {
          const bill = summarize(tickets);
          return <button key={id} className="card flex min-h-14 items-center justify-between gap-3 px-4 py-2 text-left hover:border-[var(--ink)]" onClick={() => {
            setError("");
            setReceipt(null);
            setSplitPayment(false);
            setReviewedVersion(tableBillVersion(tickets));
            setSelected(id);
          }}>
            <span><strong>Table {bill.tableNumber}</strong>{bill.tableLabel && <span className="ml-2 text-sm">{bill.tableLabel}</span>}</span>
            {restaurant && <span className="text-sm">{money(bill.totalMinor - bill.paidMinor)} due</span>}
          </button>;
        })}
      </div>
    </section>}
    {history.size > 0 && <details className="mt-4 text-sm">
      <summary className="cursor-pointer py-2">Recently closed table bills</summary>
      <div className="flex flex-wrap gap-2">
        {[...history].map(([id, order]) => <button key={id} className="btn btn-ghost" onClick={() => void viewClosedBill(id)}>
            Table {order.tableNumber} · #{order.orderNumber}
          </button>)}
      </div>
    </details>}
    {!selected && error && <p role="alert" className="mt-2 text-sm text-[var(--chili-dark)]">{error}</p>}
    {selected && <dialog ref={(node) => { if (node && !node.open) node.showModal(); }} onClose={() => setSelected(null)}
      onCancel={(event) => { if (busy) event.preventDefault(); }} aria-labelledby="table-bill-title"
      className="card fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-auto p-5 backdrop:bg-black/50">
      <h2 id="table-bill-title" className="display text-2xl">{receipt ? `Table ${receipt.tableNumber} closed` : bill ? `Table ${bill.tableNumber} bill` : "Table bill closed"}</h2>
      {receipt ? <p className="mt-3" role="status">{money(receipt.paidMinor)} in recorded payments.</p> : bill && tickets ? <>
        <ul className="my-4 divide-y divide-[var(--rule)] text-sm">
          {tickets.map((order) => <li key={order.id} className="flex items-start justify-between gap-3 py-2">
            <span><strong>#{order.orderNumber}</strong> · {ticketStatusLabel(order.status)}<br />
              <span className="text-[var(--ink-soft)]">{order.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}</span></span>
            <span>{["cancelled", "void"].includes(order.status) ? "—" : money(order.totalMinor)}</span>
          </li>)}
        </ul>
        <div className="flex justify-between border-t border-[var(--rule)] pt-3 text-sm"><span>Total {money(bill.totalMinor)} · Paid {money(bill.paidMinor)}</span><strong>{money(balance)} due</strong></div>
        {stale || !restaurant ? <p role="status" className="mt-3 text-sm">Waiting for venue and ticket details before settling this bill.</p> : awaitingService ?
          <p className="mt-3 text-sm">Mark every ticket served or cancelled to close this table.</p> :
          reviewedVersion !== currentVersion ? <button className="btn btn-ghost mt-3" disabled={busy} onClick={() => {
            setReviewedVersion(currentVersion);
            setSplitPayment(false);
            setError("");
          }}>Review updated bill</button> : <form key={reviewedVersion} className="mt-4 space-y-3" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            const method = balance > 0 ? String(form.get("method")) : null;
            const split = splitPayment ? { method: String(form.get("secondMethod")), amountMinor: Math.round(Number(form.get("secondAmount")) * 100) } : null;
            if (split && (split.method === method || split.amountMinor <= 0 || split.amountMinor >= balance)) {
              setError("Choose a different second method and enter an amount below the balance due.");
              return;
            }
            void closeBill(selected, bill, method, split);
          }}>
            {balance > 0 && <><label className="block text-sm">Payment received via
              <select name="method" required defaultValue="" className="field mt-1">
                <option value="" disabled>Choose method after receiving payment</option>
                {paymentOptions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>
            {balance > 1 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={splitPayment} onChange={(event) => setSplitPayment(event.target.checked)} /> Split between two methods</label>}
            {splitPayment && <div className="grid gap-2 sm:grid-cols-2">
              <label className="block text-sm">Second method<select name="secondMethod" required defaultValue="" className="field mt-1">
                <option value="" disabled>Choose method</option>{paymentOptions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select></label>
              <label className="block text-sm">Amount on second method<input name="secondAmount" type="number" required min="0.01" max={(balance - 1) / 100} step="0.01" className="field mt-1" /></label>
            </div>}</>}
            <button disabled={busy} className="btn btn-ink">{busy ? "Closing…" : balance > 0 ? "Record payment and close table" : "Close table"}</button>
          </form>}
      </> : <p className="mt-3 text-sm">Check the ticket list for recorded payments.</p>}
      {error && <p role="alert" className="mt-3 text-sm text-[var(--chili-dark)]">{error}</p>}
      <div className="mt-4 flex gap-2">
        {restaurant && (receipt || (bill && bill.items.length > 0)) && <button className="btn btn-ghost" disabled={busy} onClick={() => setPrinting(receipt ?? bill)}>Print {receipt ? "receipt" : "bill"}</button>}
        <button className="btn btn-ghost" disabled={busy} onClick={() => setSelected(null)}>{receipt ? "Done" : "Back to tickets"}</button>
      </div>
    </dialog>}
    <ThermalPrintSheet order={printing} kind="bill" billReference={printing ? `Combined bill #${printing.orderNumber}` : undefined} restaurant={restaurant} onDone={finishPrinting} />
  </>;
}

function summarize(tickets: Order[]): PrintableTicket {
  const first = tickets[tickets.length - 1];
  const charged = tickets.filter((order) => !["cancelled", "void"].includes(order.status));
  return {
    ...first, note: null, items: charged.flatMap((order) => order.items),
    totalMinor: charged.reduce((sum, order) => sum + order.totalMinor, 0),
    paidMinor: charged.reduce((sum, order) => sum + order.paidMinor, 0),
    taxMinor: charged.reduce((sum, order) => sum + order.taxMinor, 0),
    subtotalMinor: charged.reduce((sum, order) => sum + order.subtotalMinor, 0),
  };
}
