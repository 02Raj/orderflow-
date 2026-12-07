"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { Icons } from "@/components/icons";
import { api } from "@/lib/api";
import { getToken } from "@/lib/session";

interface SetupProgress {
  menuItems: number;
  orders: number;
  kitchenTickets: number;
}

/**
 * Three-step launch checklist for a new venue. Each step ticks itself off from real data and the
 * whole card disappears once the venue has a menu and the kitchen has handled a first ticket.
 */
export function LaunchChecklist({ fallback }: { fallback: ReactNode }) {
  const [progress, setProgress] = useState<SetupProgress | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) return;
    const controller = new AbortController();
    void api<SetupProgress>("/reports/setup", { token, signal: controller.signal })
      .then(setProgress)
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (!progress) return <>{fallback}</>;
  const steps = [
    {
      done: progress.menuItems > 0,
      body: <><Link href="/app/menu?setup=1" className="font-semibold text-[var(--ink)] underline">Import your menu</Link> by pasting your dishes and prices.</>,
    },
    {
      done: progress.orders > 0,
      body: <><Link href="/app/tables" className="font-semibold text-[var(--ink)] underline">Download a table QR</Link>, scan it from a phone (or use <strong>Preview guest menu</strong>) and send a practice order.</>,
    },
    {
      done: progress.kitchenTickets > 0,
      body: <><Link href="/app/kitchen" className="font-semibold text-[var(--ink)] underline">Check the kitchen board</Link> and accept that ticket. Cancel the practice order before service.</>,
    },
  ];
  const doneCount = steps.filter((step) => step.done).length;
  if (progress.menuItems > 0 && progress.kitchenTickets > 0) return <>{fallback}</>;

  return (
    <section className="card p-5" aria-labelledby="first-order-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="first-order-heading" className="display text-2xl">Set up your first guest order</h2>
        <p className="text-sm font-semibold text-[var(--ink-soft)]">{doneCount} of 3 done · about 5 minutes</p>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--paper-2)]" aria-hidden="true">
        <div className="h-full rounded-full bg-[var(--sage)] transition-[width]" style={{ width: `${(doneCount / 3) * 100}%` }} />
      </div>
      <ol className="mt-4 space-y-3 text-sm text-[var(--ink-soft)]">
        {steps.map((step, i) => (
          <li key={i} className="flex items-start gap-3">
            <span
              className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold ${step.done ? "bg-[var(--sage)] text-white" : "border border-[var(--rule)] text-[var(--ink)]"}`}
              aria-label={step.done ? "Done" : `Step ${i + 1}`}
            >
              {step.done ? <Icons.check size={14} /> : i + 1}
            </span>
            <span className={step.done ? "line-through decoration-[var(--rule)]" : ""}>{step.body}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
