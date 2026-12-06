"use client";

import { useCallback, useRef, useState } from "react";
import { api, formatMoney } from "@/lib/api";
import { resolvePaymentMethods } from "@/lib/payment-methods";
import { getToken, getUser } from "@/lib/session";
import { TipPicker } from "./tip-picker";
import { tableBillVersion } from "@/lib/table-bill";
import type { DiningTable, Order, Restaurant } from "@/lib/types";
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
  const [tip, setTip] = useState(0);
  const [mode, setMode] = useState<"full" | "equal" | "items">("full");
  const [ways, setWays] = useState(2);
  const [picked, setPicked] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [moveTables, setMoveTables] = useState<DiningTable[] | null>(null);
  const [discountFor, setDiscountFor] = useState<string | null>(null);
  const canDiscount = ["owner", "manager"].includes(getUser()?.role ?? "");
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
  const share = Math.min(balance, Math.ceil(balance / ways));
  const unpaid = (tickets ?? []).filter((order) => !["cancelled", "void"].includes(order.status) && order.totalMinor > order.paidMinor)
    .flatMap((order) => order.items.filter((item) => !item.paidAt));
  const estimate = unpaid.filter((item) => picked.includes(item.id)).reduce((sum, item) => sum + (item.lineTotalMinor ?? 0), 0);
  const awaitingService = tickets?.some((order) => !["served", "cancelled", "void"].includes(order.status));

  function resetDialog() {
    setError("");
    setNotice("");
    setReceipt(null);
    setSplitPayment(false);
    setTip(0);
    setMode("full");
    setPicked([]);
    setMoveTables(null);
    setDiscountFor(null);
  }

  /** Shared runner for bill actions: one at a time, refresh afterwards. */
  async function act(run: (token: string) => Promise<void>, fallback: string) {
    const token = getToken();
    if (!token || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await run(token);
    } catch (error) {
      setError(error instanceof Error ? error.message : fallback);
    } finally {
      refresh();
      submitting.current = false;
      setBusy(false);
    }
  }

  function payPart(sessionId: string, body: { method: string; amountMinor?: number; itemIds?: string[] }) {
    void act(async (token) => {
      const result = await api<{ paidMinor: number; balanceMinor: number; closed: boolean }>(`/orders/table-bills/${sessionId}/payments`, {
        method: "POST", token, json: { ...body, tipMinor: tip, version: reviewedVersion }, signal: AbortSignal.timeout(10000),
      });
      setTip(0);
      setPicked([]);
      if (result.closed && bill) setReceipt({ ...bill, paidMinor: bill.totalMinor, settled: true });
      else setNotice(`${money(result.paidMinor)} recorded. ${money(result.balanceMinor)} still due.`);
    }, "Could not record that payment. Refresh the bill before trying again.");
  }

  async function closeBill(sessionId: string, bill: PrintableTicket, method: string | null, split: { method: string; amountMinor: number } | null) {
    const token = getToken();
    if (!token || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      await api(`/orders/table-bills/${sessionId}/close`, {
        method: "POST", token, json: { method, split, version: reviewedVersion, tipMinor: method ? tip : 0 }, signal: AbortSignal.timeout(10000),
      });
      setReceipt({ ...bill, paidMinor: bill.totalMinor, settled: true, tipMinor: method ? tip : 0 });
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
            resetDialog();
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
          {tickets.map((order) => <li key={order.id} className="flex flex-wrap items-start justify-between gap-3 py-2">
            <span><strong>#{order.orderNumber}</strong> · {ticketStatusLabel(order.status)}<br />
              <span className="text-[var(--ink-soft)]">{order.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}</span></span>
            <span className="text-right">{["cancelled", "void"].includes(order.status) ? "—" : money(order.totalMinor)}
              {order.discountMinor ? <span className="block text-xs text-[var(--ink-soft)]">−{money(order.discountMinor)} {order.discountReason}</span> : null}
              {canDiscount && !order.paidMinor && !["cancelled", "void"].includes(order.status) ?
                <button type="button" className="block text-xs underline" disabled={busy} onClick={() => setDiscountFor(discountFor === order.id ? null : order.id)}>Discount</button> : null}
            </span>
            {discountFor === order.id ? <form className="basis-full grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              const percent = String(form.get("unit")) === "percent";
              const value = Number(form.get("value") || 0);
              void act(async (token) => {
                await api(`/orders/${order.id}/discount`, {
                  method: "POST", token,
                  json: percent ? { percentBp: Math.round(value * 100), reason: form.get("reason") } : { amountMinor: Math.round(value * 100), reason: form.get("reason") },
                });
                setDiscountFor(null);
              }, "Could not apply the discount.");
            }}>
              <span className="flex gap-1"><input name="value" type="number" min={0} step="0.01" required aria-label="Discount" className="field" />
                <select name="unit" aria-label="Discount unit" className="field w-20"><option value="amount">{restaurant?.currency ?? "$"}</option><option value="percent">%</option></select></span>
              <input name="reason" maxLength={160} placeholder="Reason, e.g. Comp — long wait" aria-label="Discount reason" className="field" />
              <button className="btn btn-ink" disabled={busy}>Apply</button>
              <p className="text-xs text-[var(--ink-soft)] sm:col-span-3">Use 100% to comp the ticket. Enter 0 to remove a discount. Tax is recalculated.</p>
            </form> : null}
          </li>)}
        </ul>
        <div className="flex justify-between border-t border-[var(--rule)] pt-3 text-sm"><span>Total {money(bill.totalMinor)} · Paid {money(bill.paidMinor)}</span><strong>{money(balance)} due</strong></div>
        {stale || !restaurant ? <p role="status" className="mt-3 text-sm">Waiting for venue and ticket details before settling this bill.</p> :
          reviewedVersion !== currentVersion ? <button className="btn btn-ghost mt-3" disabled={busy} onClick={() => {
            setReviewedVersion(currentVersion);
            setSplitPayment(false);
            setPicked([]);
            setError("");
          }}>Review updated bill</button> : <div className="mt-4 space-y-3">
            {balance > 0 && <div role="tablist" aria-label="How is the table paying?" className="flex flex-wrap gap-1.5">
              {([["full", "Pay all"], ["equal", "Split equally"], ["items", "Split by item"]] as const).map(([key, label]) => (
                <button key={key} type="button" role="tab" aria-selected={mode === key} onClick={() => { setMode(key); setTip(0); }}
                  className={`min-h-10 rounded-full border px-3 text-sm ${mode === key ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--rule)]"}`}>{label}</button>
              ))}
            </div>}
            {mode === "full" || balance <= 0 ? (awaitingService ?
              <p className="text-sm">Mark every ticket served or cancelled to close this table, or take part-payments with a split.</p> :
              <form key={reviewedVersion} className="space-y-3" onSubmit={(event) => {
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
                {balance > 0 && <><MethodSelect name="method" options={paymentOptions} />
                {restaurant.tipsEnabled !== false && <TipPicker baseMinor={bill.subtotalMinor} value={tip} onChange={setTip} money={money} disabled={busy} />}
                {balance > 1 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={splitPayment} onChange={(event) => setSplitPayment(event.target.checked)} /> Split between two methods</label>}
                {splitPayment && <div className="grid gap-2 sm:grid-cols-2">
                  <label className="block text-sm">Second method<select name="secondMethod" required defaultValue="" className="field mt-1">
                    <option value="" disabled>Choose method</option>{paymentOptions.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select></label>
                  <label className="block text-sm">Amount on second method<input name="secondAmount" type="number" required min="0.01" max={(balance - 1) / 100} step="0.01" className="field mt-1" /></label>
                </div>}</>}
                <button disabled={busy} className="btn btn-ink">{busy ? "Closing…" : balance > 0 ? `Record ${money(balance + tip)} and close table` : "Close table"}</button>
              </form>) : mode === "equal" ? <form className="space-y-3" onSubmit={(event) => {
                  event.preventDefault();
                  const form = new FormData(event.currentTarget);
                  payPart(selected, { method: String(form.get("method")), amountMinor: Math.round(Number(form.get("amount")) * 100) });
                }}>
                  <div className="flex items-center gap-3 text-sm">
                    <span>Split</span>
                    <button type="button" className="btn btn-ghost min-h-10 px-3" aria-label="Fewer people" onClick={() => setWays(Math.max(2, ways - 1))}>−</button>
                    <strong aria-live="polite">{ways} ways</strong>
                    <button type="button" className="btn btn-ghost min-h-10 px-3" aria-label="More people" onClick={() => setWays(Math.min(20, ways + 1))}>+</button>
                    <span className="text-[var(--ink-soft)]">≈ {money(share)} each</span>
                  </div>
                  <label className="block text-sm">This payment
                    <input key={`${ways}:${balance}`} name="amount" type="number" required min="0.01" max={balance / 100} step="0.01" defaultValue={share / 100} className="field mt-1" />
                  </label>
                  <MethodSelect name="method" options={paymentOptions} />
                  {restaurant.tipsEnabled !== false && <TipPicker baseMinor={Math.round(share * bill.subtotalMinor / Math.max(1, bill.totalMinor))} value={tip} onChange={setTip} money={money} disabled={busy} />}
                  <button disabled={busy} className="btn btn-ink">{busy ? "Recording…" : "Take this share"}</button>
                </form> : <form className="space-y-3" onSubmit={(event) => {
                  event.preventDefault();
                  if (!picked.length) { setError("Tick the items this guest is paying for."); return; }
                  payPart(selected, { method: String(new FormData(event.currentTarget).get("method")), itemIds: picked });
                }}>
                  <fieldset className="space-y-1">
                    <legend className="mb-1 text-sm font-semibold">Items this guest is paying for</legend>
                    {unpaid.map((item) => <label key={item.id} className="flex min-h-10 items-center justify-between gap-2 rounded-lg border border-[var(--rule)] px-3 text-sm">
                      <span className="flex items-center gap-2"><input type="checkbox" checked={picked.includes(item.id)}
                        onChange={(event) => setPicked(event.target.checked ? [...picked, item.id] : picked.filter((id) => id !== item.id))} />
                        {item.quantity} × {item.name}</span>
                      <span>{money(item.lineTotalMinor ?? 0)}</span>
                    </label>)}
                    {!unpaid.length && <p className="text-sm text-[var(--ink-soft)]">Every item is paid. Use Pay all to settle any remainder.</p>}
                  </fieldset>
                  {picked.length > 0 && <p className="text-sm">Items {money(estimate)} plus their share of tax and charges.</p>}
                  <MethodSelect name="method" options={paymentOptions} />
                  {restaurant.tipsEnabled !== false && <TipPicker baseMinor={estimate} value={tip} onChange={setTip} money={money} disabled={busy} />}
                  <button disabled={busy || !picked.length} className="btn btn-ink">{busy ? "Recording…" : "Pay for these items"}</button>
                </form>}
            {notice && <p role="status" className="text-sm">{notice}</p>}
            <div className="border-t border-[var(--rule)] pt-3">
              {moveTables === null ? <button type="button" className="text-sm underline" disabled={busy} onClick={() => void act(async (token) => {
                setMoveTables(await api<DiningTable[]>("/tables", { token }));
              }, "Could not load tables.")}>Move to another table</button> : <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
                event.preventDefault();
                const tableId = String(new FormData(event.currentTarget).get("tableId"));
                void act(async (token) => {
                  const moved = await api<{ tableNumber: number }>(`/orders/table-bills/${selected}/move`, { method: "POST", token, json: { tableId } });
                  setMoveTables(null);
                  setNotice(`Bill moved to table ${moved.tableNumber}.`);
                }, "Could not move the bill.");
              }}>
                <label className="block text-sm">Move bill to
                  <select name="tableId" required defaultValue="" className="field mt-1">
                    <option value="" disabled>Choose a free table</option>
                    {moveTables.filter((table) => table.isActive && ![...tables.values()].some((list) => list[0]?.tableId === table.id))
                      .map((table) => <option key={table.id} value={table.id}>Table {table.tableNumber}{table.label ? ` · ${table.label}` : ""}</option>)}
                  </select>
                </label>
                <button className="btn btn-ink" disabled={busy}>Move</button>
                <button type="button" className="btn btn-ghost" onClick={() => setMoveTables(null)}>Cancel</button>
              </form>}
            </div>
          </div>}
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
    serviceChargeMinor: charged.reduce((sum, order) => sum + (order.serviceChargeMinor ?? 0), 0),
    municipalityFeeMinor: charged.reduce((sum, order) => sum + (order.municipalityFeeMinor ?? 0), 0),
    discountMinor: charged.reduce((sum, order) => sum + (order.discountMinor ?? 0), 0),
    tipMinor: 0,
  };
}

function MethodSelect({ name, options }: { name: string; options: { id: string; label: string }[] }) {
  return <label className="block text-sm">Payment received via
    <select name={name} required defaultValue="" className="field mt-1">
      <option value="" disabled>Choose method after receiving payment</option>
      {options.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
    </select>
  </label>;
}
