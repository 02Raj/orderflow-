"use client";

import { useSyncExternalStore } from "react";
import { Icons } from "@/components/icons";

export type TicketSource = "qr" | "waiter" | "pickup";
export type TicketStatus = "new" | "accepted" | "firing" | "ready";

export type TicketLine = { itemId: string; name: string; qty: number; mods: string[] };

export type KitchenTicket = {
  id: number;
  label: string;
  source: TicketSource;
  lines: TicketLine[];
  allergies: string[];
  status: TicketStatus;
  createdAt: number;
  readyAt?: number;
  pickupNo?: number;
};

export type NewTicket = {
  source: TicketSource;
  /** Table name for dine-in, guest name for pickup */
  label: string;
  lines: TicketLine[];
  allergies?: string[];
  /** Backdates the ticket so scenarios can show urgency colours */
  ageSeconds?: number;
  status?: TicketStatus;
};

export type KitchenState = {
  tickets: KitchenTicket[];
  nextId: number;
  nextPickup: number;
  cleared: number;
  soldOut: string[];
};

export type KitchenAction =
  | { type: "add"; at: number; tickets: NewTicket[] }
  | { type: "advance"; id: number; to: TicketStatus; at: number }
  | { type: "bump"; id: number }
  | { type: "toggleSoldOut"; itemId: string; soldOut?: boolean }
  | { type: "reset" };

export const initialKitchen: KitchenState = { tickets: [], nextId: 1, nextPickup: 41, cleared: 0, soldOut: [] };

export function kitchenReducer(state: KitchenState, action: KitchenAction): KitchenState {
  switch (action.type) {
    case "add": {
      let { nextId, nextPickup } = state;
      const added = action.tickets.map((t): KitchenTicket => {
        const pickupNo = t.source === "pickup" ? nextPickup++ : undefined;
        return {
          id: nextId++,
          label: pickupNo ? `Pickup #${pickupNo} · ${t.label}` : t.label,
          source: t.source,
          lines: t.lines,
          allergies: t.allergies ?? [],
          status: t.status ?? "new",
          createdAt: action.at - (t.ageSeconds ?? 0) * 1000,
          pickupNo,
        };
      });
      return { ...state, nextId, nextPickup, tickets: [...state.tickets, ...added] };
    }
    case "advance":
      return {
        ...state,
        tickets: state.tickets.map((t) =>
          t.id === action.id ? { ...t, status: action.to, readyAt: action.to === "ready" ? action.at : undefined } : t,
        ),
      };
    case "bump":
      return { ...state, cleared: state.cleared + 1, tickets: state.tickets.filter((t) => t.id !== action.id) };
    case "toggleSoldOut": {
      const isOut = state.soldOut.includes(action.itemId);
      const next = action.soldOut ?? !isOut;
      if (next === isOut) return state;
      return {
        ...state,
        soldOut: next ? [...state.soldOut, action.itemId] : state.soldOut.filter((id) => id !== action.itemId),
      };
    }
    case "reset":
      return initialKitchen;
  }
}

// One shared 1-second clock. Renders 0 on the server so timers never cause hydration mismatches.
let clockNow = 0;
let clockTimer: number | undefined;
const clockListeners = new Set<() => void>();

function subscribeClock(listener: () => void) {
  clockListeners.add(listener);
  if (clockTimer === undefined) {
    clockNow = Date.now();
    clockTimer = window.setInterval(() => {
      clockNow = Date.now();
      clockListeners.forEach((l) => l());
    }, 1000);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer !== undefined) {
      window.clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };
}

export function useClock() {
  return useSyncExternalStore(subscribeClock, () => clockNow, () => 0);
}

export function elapsedSeconds(ticket: KitchenTicket, now: number) {
  return Math.max(0, Math.floor(((ticket.readyAt ?? now) - ticket.createdAt) / 1000));
}

export function formatElapsed(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function urgencyClass(seconds: number) {
  if (seconds >= 600) return "urgency-hot";
  if (seconds >= 300) return "urgency-warn";
  return "urgency-ok";
}

export const STATUS_LABEL: Record<TicketStatus, string> = {
  new: "New",
  accepted: "Accepted",
  firing: "Firing",
  ready: "Ready on pass",
};

const STATUS_TONE: Record<TicketStatus, string> = {
  new: "bg-[#f3d0c8] text-[var(--chili-dark)]",
  accepted: "bg-[var(--paper-2)] text-[var(--ink)]",
  firing: "bg-[#f3e3b6] text-[#5c4308]",
  ready: "bg-[#cfe3d6] text-[#1e3d2e]",
};

export const SOURCE_LABEL: Record<TicketSource, string> = {
  qr: "Table QR",
  waiter: "Waiter",
  pickup: "Pickup",
};

/** Full four-step kitchen flow: Accept → Start firing → Mark ready → Bump. */
export function nextStep(status: TicketStatus): { label: string; to: TicketStatus | "bump"; className: string } {
  switch (status) {
    case "new":
      return { label: "Accept", to: "accepted", className: "bg-[var(--chili)] text-white hover:bg-[var(--chili-dark)]" };
    case "accepted":
      return { label: "Start firing", to: "firing", className: "bg-[var(--amber)] text-[var(--ink)] hover:brightness-95" };
    case "firing":
      return { label: "Mark ready", to: "ready", className: "bg-[var(--sage)] text-white hover:brightness-110" };
    case "ready":
      return { label: "Bump · Clear", to: "bump", className: "bg-[var(--ink)] text-[var(--ticket)] hover:bg-black" };
  }
}

export function KdsTicket({
  ticket,
  now,
  step,
  onStep,
  compact = false,
}: {
  ticket: KitchenTicket;
  now: number;
  step: { label: string; className: string };
  /** Receives the click time so callers stay pure */
  onStep: (at: number) => void;
  compact?: boolean;
}) {
  const seconds = elapsedSeconds(ticket, now);
  const isNew = ticket.status === "new";

  return (
    <article
      aria-label={`${ticket.label}, ${STATUS_LABEL[ticket.status]}`}
      className={`flex flex-col rounded-xl bg-[var(--ticket)] text-[var(--ink)] ${compact ? "p-3" : "p-3.5"} ${
        isNew ? "card-new ring-2 ring-[var(--chili)]" : "rise-in ring-1 ring-black/5"
      } ${ticket.status === "ready" ? "opacity-95" : ""}`}
    >
      <header className="flex items-start justify-between gap-2 border-b border-dashed border-[var(--rule)] pb-2">
        <div className="min-w-0">
          <p className={`truncate font-bold ${compact ? "text-sm" : "text-[15px]"}`}>{ticket.label}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-soft)]">
            <span className="rounded border border-[var(--rule)] px-1.5 py-px">{SOURCE_LABEL[ticket.source]}</span>
            <span className={`rounded px-1.5 py-px ${STATUS_TONE[ticket.status]}`}>{STATUS_LABEL[ticket.status]}</span>
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums ${urgencyClass(seconds)}`}
          aria-label={`Waiting ${formatElapsed(seconds)}`}
        >
          <Icons.clock size={12} />
          {formatElapsed(seconds)}
        </span>
      </header>

      {ticket.allergies.length > 0 && (
        <p className="mt-2 flex items-start gap-1.5 rounded-lg border border-[var(--chili)] bg-[#fbe9e5] px-2 py-1.5 text-xs font-bold text-[var(--chili-dark)]">
          <Icons.alert size={14} className="mt-px shrink-0" />
          <span>ALLERGY: {ticket.allergies.join(" · ")}</span>
        </p>
      )}

      <ul className={`mt-2 flex-1 space-y-1.5 ${compact ? "text-xs" : "text-sm"}`}>
        {ticket.lines.map((line, index) => (
          <li key={`${line.itemId}-${index}`} className={ticket.status === "ready" ? "text-[var(--ink-soft)] line-through decoration-[var(--sage)]" : ""}>
            <span className="font-bold">{line.qty}×</span> {line.name}
            {line.mods.length > 0 && (
              <span className="block pl-5 text-[var(--chili-dark)]">• {line.mods.join(" · ")}</span>
            )}
          </li>
        ))}
      </ul>

      <button
        type="button"
        onClick={() => onStep(Date.now())}
        className={`mt-3 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg px-3 text-sm! font-semibold! transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ticket)] ${step.className}`}
      >
        {step.label}
        <Icons.arrowRight size={14} />
      </button>
    </article>
  );
}
