"use client";

import { syncIsStale, useNow, useOrderStream } from "@/lib/use-order-stream";
import { getToken } from "@/lib/session";
import Link from "next/link";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const sessionAvailable = () => Boolean(getToken());
const serverSession = () => false;

export default function PickupDisplayPage() {
  const { orders, ready, lastSyncAt, syncFailed } = useOrderStream(true);
  const now = useNow();
  const signedIn = useSyncExternalStore(subscribe, sessionAvailable, serverSession);
  const stale = syncIsStale(lastSyncAt, now) || syncFailed;
  const pickups = orders.filter((order) => order.fulfillmentType === "takeaway" && order.status === "ready")
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  return (
    <main className="min-h-screen bg-[var(--board)] p-6 text-center text-[var(--ticket)] sm:p-10">
      <h1 className="display text-5xl">Ready for pickup</h1>
      {!signedIn ? <Link href="/login" className="mt-6 inline-block underline">Staff sign in</Link> : stale ? <p className="mt-6" role="alert">Please check with staff for your order.</p> : !ready ? (
        <p className="mt-6" role="status">Connecting…</p>
      ) : pickups.length ? (
        <ul className="mt-8 flex flex-wrap justify-center gap-4" aria-live="polite">
          {pickups.map((order) => <li key={order.id} className="rounded-xl bg-[var(--ticket)] px-7 py-4 text-5xl font-bold text-[var(--ink)]">#{order.orderNumber}</li>)}
        </ul>
      ) : <p className="mt-6" role="status">Ready order numbers will appear here.</p>}
    </main>
  );
}
