"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Icons } from "@/components/icons";
import { api } from "@/lib/api";
import { getToken, type SessionUser } from "@/lib/session";

/** Per-user flag: the tour was finished or skipped on this device. */
const DONE_PREFIX = "ordernflow:tour_done:";
/** Older flag from the demo-only tour. */
const LEGACY_DEMO_DONE = "ordernflow:demo_tour_done";
/** Written by the signup page for a brand-new venue. */
const ONBOARDING_KEY = "ordernflow:onboarding";
/** Current step, so a page reload doesn't send the user back to step 1. */
const STEP_KEY = "ordernflow:tour_step";

export interface SetupProgress {
  menuItems: number;
  orders: number;
  kitchenTickets: number;
  taxNumber?: boolean;
  staffLogins?: number;
}

export interface TourStep {
  id: string;
  title: string;
  description: string;
  todo: string[];
  href: string;
  actionLabel: string;
  done?: (progress: SetupProgress) => boolean;
}

const DEMO_STEPS: TourStep[] = [
  {
    id: "demo-floor",
    title: "Welcome to Harbour & Rye",
    description: "This is the live Floor dashboard. Every guest QR order and waiter ticket appears here with a running timer so nothing gets missed during a rush.",
    todo: ["The demo has 8 tables, a full British bistro menu, modifiers and UK VAT."],
    href: "/app",
    actionLabel: "View Floor",
  },
  {
    id: "demo-tables",
    title: "Table QR codes, no app needed",
    description: "Every table has a QR code. Guests open the menu in their phone browser, pick options or add allergy notes, and send the order straight to the kitchen.",
    todo: ["Open any table and tap Preview guest menu to order as a guest."],
    href: "/app/tables",
    actionLabel: "Open Tables & QR",
  },
  {
    id: "demo-take-order",
    title: "Kitchen display and waiter mode",
    description: "Chefs see new tickets on the Kitchen screen, while floor staff ring up orders on any phone from Take order.",
    todo: ["Place a test order in Take order, then watch it appear in Tickets and Kitchen."],
    href: "/app/take-order",
    actionLabel: "Try Take order",
  },
  {
    id: "demo-reports",
    title: "Reports, staff and local tax",
    description: "Review sales, top dishes and tax in Reports, or add logins for your kitchen and floor team in Staff.",
    todo: ["Ready for your own venue? Sign out and choose Start for free."],
    href: "/app/reports",
    actionLabel: "View Reports",
  },
];

function ownerSteps(restaurantName: string, isOwner: boolean): TourStep[] {
  const steps: TourStep[] = [
    {
      id: "welcome",
      title: `Welcome to ${restaurantName || "your venue"}`,
      description: "This short tour sets up your venue for its first real order, in about 10 minutes. Each step opens the right page and shows what to do there.",
      todo: [
        "Use Next step to move on. The link at the bottom left opens that step’s page.",
        "Steps tick themselves off as you finish them. Minimize the tour while you work.",
        "Reopen the tour any time from Guided tour in the sidebar.",
      ],
      href: "/app",
      actionLabel: "Stay on Floor",
    },
    {
      id: "settings",
      title: "Check your venue and tax settings",
      description: "Your country preset set the currency, timezone and tax rate at signup. Check them before guests see prices.",
      todo: [
        "Confirm the tax rate and whether menu prices include tax.",
        "Add your tax number (for example TRN, VAT number or ABN) so bills print as a tax invoice.",
        "Add a service charge only if your venue uses one.",
        "Choose the payment methods your staff accept.",
      ],
      href: "/app/settings",
      actionLabel: "Open Settings",
      done: (p) => Boolean(p.taxNumber),
    },
    {
      id: "menu",
      title: "Add your menu",
      description: "The fastest way is to paste the menu you already have, from a PDF, website or spreadsheet.",
      todo: [
        "Put each category on its own line ending with a colon, for example Coffee:",
        "Then one dish per line with its price, for example Flat white 14",
        "Check the preview, import it, then add photos, options and allergens to each dish.",
      ],
      href: "/app/menu?setup=1",
      actionLabel: "Open Menu",
      done: (p) => p.menuItems > 0,
    },
    {
      id: "tables",
      title: "Print your table QR codes",
      description: "Your tables were created at signup. Each one has its own QR code that opens your menu in the guest’s phone browser.",
      todo: [
        "Rename tables or add areas such as Terrace if you need them.",
        "Tap Preview guest menu and send yourself a practice order.",
        "Download each QR and print it for the table.",
      ],
      href: "/app/tables",
      actionLabel: "Open Tables & QR",
      done: (p) => p.orders > 0,
    },
    {
      id: "kitchen",
      title: "Open the kitchen board",
      description: "Every order lands here: table QR, waiter and pickup orders. Run it on a tablet or laptop in the kitchen.",
      todo: [
        "Accept your practice order, then mark it ready.",
        "Tap Enable ticket chime so new tickets ring.",
        "Cancel the practice order before service.",
      ],
      href: "/app/kitchen",
      actionLabel: "Open Kitchen",
      done: (p) => p.kitchenTickets > 0,
    },
    {
      id: "take-order",
      title: "Take orders and settle bills",
      description: "Waiters take orders on any phone. Table bills can be split equally or by item, with tips, discounts and part-payments.",
      todo: [
        "Pick a table, add dishes and send the ticket to the kitchen.",
        "Guests keep paying on your existing card terminal or in cash.",
      ],
      href: "/app/take-order",
      actionLabel: "Open Take order",
    },
  ];
  if (isOwner) {
    steps.push({
      id: "staff",
      title: "Add your team",
      description: "Give the kitchen and floor their own logins so they only see what they need.",
      todo: [
        "Invite a kitchen login for the kitchen tablet.",
        "Invite floor staff and set a 4-digit PIN for quick staff switching.",
      ],
      href: "/app/staff",
      actionLabel: "Open Staff",
      done: (p) => (p.staffLogins ?? 0) > 0,
    });
  }
  steps.push(
    {
      id: "pickup",
      title: "Share your pickup link",
      description: "Regulars can order ahead for collection from a link you own, with no commission per order.",
      todo: [
        "Turn pickup orders on, then tap Copy pickup link.",
        "Add the link to your Instagram bio, Google profile and WhatsApp.",
        "Pickup orders land on the same kitchen board.",
      ],
      href: "/app/settings#online-pickup",
      actionLabel: "Open Online pickup",
    },
    {
      id: "reports",
      title: "Close the day",
      description: "Reports show sales, tax, tips and top dishes. At closing, count the cash drawer and run the Z-report.",
      todo: ["That’s the whole setup. Send a real order when you’re ready to go live."],
      href: "/app/reports",
      actionLabel: "Open Reports",
    },
  );
  return steps;
}

const STAFF_STEPS: TourStep[] = [
  {
    id: "staff-floor",
    title: "Your Floor dashboard",
    description: "Open tickets, tables and pickups waiting for handover all show here, live.",
    todo: ["A red ring means the kitchen hasn’t accepted a ticket yet."],
    href: "/app",
    actionLabel: "View Floor",
  },
  {
    id: "staff-take-order",
    title: "Take an order",
    description: "Pick a table or enter a pickup name, add dishes with their options, and send it to the kitchen.",
    todo: ["Guests can also order from the QR code on their table."],
    href: "/app/take-order",
    actionLabel: "Open Take order",
  },
  {
    id: "staff-tickets",
    title: "Tickets and bills",
    description: "Find any open ticket, add items, split the bill, add a tip and record the payment.",
    todo: ["Use Switch staff in the sidebar to hand the device to a colleague with their PIN."],
    href: "/app/orders",
    actionLabel: "Open Tickets",
  },
];

const KITCHEN_STEPS: TourStep[] = [
  {
    id: "kitchen-board",
    title: "Your kitchen board",
    description: "Table QR, waiter and pickup orders all arrive here as tickets.",
    todo: [
      "Accept a new ticket when you start it, then mark it ready when it’s done.",
      "Tap Enable ticket chime so new tickets ring.",
      "Keep this screen open during service; it reconnects by itself.",
    ],
    href: "/app/kitchen",
    actionLabel: "Open Kitchen",
  },
];

export function tourStepsFor(user: Pick<SessionUser, "email" | "role">, restaurantName: string, demo: boolean): TourStep[] {
  if (demo) return DEMO_STEPS;
  if (user.role === "kitchen") return KITCHEN_STEPS;
  if (user.role === "staff") return STAFF_STEPS;
  return ownerSteps(restaurantName, user.role === "owner");
}

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
function notify() {
  listeners.forEach((listener) => listener());
}

function readStep(userId: string) {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(STEP_KEY) ?? "null") as { userId?: string; index?: number } | null;
    return saved?.userId === userId && typeof saved.index === "number" ? saved.index : 0;
  } catch {
    return 0;
  }
}

export function GuidedTour({
  user,
  restaurantName,
  externalOpen,
  openRequest = 0,
  onExternalClose,
}: {
  user: SessionUser;
  restaurantName: string;
  externalOpen?: boolean;
  /** Bumped each time the sidebar button is pressed, so a minimized tour expands again. */
  openRequest?: number;
  onExternalClose?: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const doneKey = `${DONE_PREFIX}${user.id}`;
  const [dismissed, setDismissed] = useState(false);
  const [idx, setIdx] = useState(() => (typeof window === "undefined" ? 0 : readStep(user.id)));
  const [progress, setProgress] = useState<SetupProgress | null>(null);
  const [newVenue, setNewVenue] = useState(false);
  const [minimizedAt, setMinimizedAt] = useState<number | null>(null);

  const demo = useSyncExternalStore(
    subscribe,
    () => user.email.endsWith("@harbourandrye.demo") || new URLSearchParams(window.location.search).get("demo") === "1",
    () => false,
  );
  const finished = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(doneKey) === "1" || (demo && window.localStorage.getItem(LEGACY_DEMO_DONE) === "1"),
    () => true,
  );
  const justSignedUp = useSyncExternalStore(subscribe, () => window.localStorage.getItem(ONBOARDING_KEY) !== null, () => false);
  const canSetUp = user.role === "owner" || user.role === "manager";

  // Setup progress ticks steps off and tells us whether this venue is still new (no menu yet).
  useEffect(() => {
    const token = getToken();
    if (!token || !canSetUp || demo) return;
    const controller = new AbortController();
    void api<SetupProgress>("/reports/setup", { token, signal: controller.signal })
      .then((value) => {
        setProgress(value);
        setNewVenue(value.menuItems === 0);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [canSetUp, demo, pathname, externalOpen]);

  const steps = tourStepsFor(user, restaurantName, demo);
  const autoOpen = !finished && (demo || (canSetUp && (justSignedUp || newVenue)));
  if (!externalOpen && (!autoOpen || dismissed)) return null;

  const index = Math.min(idx, steps.length - 1);
  const current = steps[index];
  const isLast = index === steps.length - 1;
  const doneCount = progress ? steps.filter((step) => step.done?.(progress)).length : 0;
  const trackable = steps.filter((step) => step.done).length;
  const currentDone = Boolean(progress && current.done?.(progress));
  const minimized = minimizedAt === openRequest;

  function goTo(nextIdx: number) {
    setIdx(nextIdx);
    window.sessionStorage.setItem(STEP_KEY, JSON.stringify({ userId: user.id, index: nextIdx }));
    const href = steps[nextIdx].href;
    if (href.split("#")[0].split("?")[0] !== pathname) router.push(href);
  }

  function closeTour() {
    window.localStorage.setItem(doneKey, "1");
    if (demo) window.localStorage.setItem(LEGACY_DEMO_DONE, "1");
    window.localStorage.removeItem(ONBOARDING_KEY);
    window.sessionStorage.removeItem(STEP_KEY);
    if (window.location.search.includes("demo=1")) window.history.replaceState({}, "", window.location.pathname);
    setDismissed(true);
    setMinimizedAt(null);
    setIdx(0);
    notify();
    onExternalClose?.();
  }

  if (minimized) {
    return (
      <>
      <div aria-hidden="true" className="h-16" />
      <button
        type="button"
        onClick={() => setMinimizedAt(null)}
        className="ticket-shadow fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 rounded-full border border-[var(--rule)] bg-[var(--ticket)] px-4 py-2 text-xs font-semibold text-[var(--ink)] md:bottom-6 md:right-6"
      >
        Setup tour · Step {index + 1} of {steps.length}
        {progress && trackable ? ` · ${doneCount}/${trackable} done` : ""}
      </button>
      </>
    );
  }

  return (
    <>
    {/* Room at the end of the page so the fixed card never hides the last buttons. */}
    <div aria-hidden="true" className="h-[26rem]" />
    <div
      role="dialog"
      aria-modal="false"
      aria-labelledby="guided-tour-title"
      className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 w-[calc(100vw-2rem)] max-w-md md:bottom-6 md:right-6"
    >
      <div className="ticket-shadow overflow-hidden rounded-2xl border border-[var(--rule)] bg-[var(--ticket)] text-[var(--ink)]">
        <div className="h-1.5 w-full bg-[var(--paper-2)]" aria-hidden="true">
          <div className="h-full bg-[var(--chili)] transition-all duration-300" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
        </div>

        <div className="max-h-[55dvh] overflow-y-auto p-4 md:max-h-[70dvh] md:p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-[#f3d0c8] px-2.5 py-0.5 text-[11px] font-bold text-[var(--chili-dark)]">
              Step {index + 1} of {steps.length}
              {progress && trackable ? ` · ${doneCount} of ${trackable} set up` : ""}
            </span>
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setMinimizedAt(openRequest)} className="text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] hover:underline">
                Minimize
              </button>
              <button type="button" onClick={closeTour} className="text-xs font-medium text-[var(--ink-soft)] hover:text-[var(--ink)] hover:underline">
                {isLast ? "Close" : "Skip tour"}
              </button>
            </div>
          </div>

          <h2 id="guided-tour-title" className="display mt-3 flex items-center gap-2 text-2xl leading-tight">
            {currentDone ? (
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--sage)] text-white" aria-label="Done">
                <Icons.check size={14} />
              </span>
            ) : null}
            {current.title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">{current.description}</p>

          <div className="mt-3 rounded-xl border border-[var(--rule)] bg-[var(--paper)] px-3 py-2 text-xs text-[var(--ink-soft)]">
            <p className="font-semibold text-[var(--ink)]">{steps === DEMO_STEPS ? "Try this" : "What to do"}</p>
            <ul className="mt-1 list-disc space-y-1 pl-4">
              {current.todo.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-[var(--rule)] pt-4">
            <button type="button" onClick={() => router.push(current.href)}
              className="text-xs font-semibold text-[var(--chili-dark)] underline hover:text-[var(--chili)]">
              {current.actionLabel} ↗
            </button>
            <div className="flex items-center gap-2">
              {index > 0 ? (
                <button type="button" onClick={() => goTo(index - 1)} className="btn btn-ghost min-h-9 px-3 py-1.5 text-xs">Back</button>
              ) : null}
              {!isLast ? (
                <button type="button" onClick={() => goTo(index + 1)} className="btn btn-chili min-h-9 px-4 py-1.5 text-xs">Next step →</button>
              ) : (
                <button type="button" onClick={closeTour} className="btn min-h-9 bg-[var(--sage)] px-4 py-1.5 text-xs text-white">Finish tour ✓</button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
    </>
  );
}
