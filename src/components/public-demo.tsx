"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { BrandLink } from "@/components/brand";
import { ApiError, api } from "@/lib/api";

const statusLabels = ["Waiting for a sample order", "New order · Table 4", "Preparing", "Ready"];
const kitchenActions = ["Send a sample from this device", "Accept ticket", "Mark ready", "Reset demo"];

const demoHighlights = [
  {
    step: "01",
    title: "Open a live demo session",
    copy: "Creates a temporary Table 4 QR and connected Kitchen screen in one click.",
  },
  {
    step: "02",
    title: "Scan on your phone or open a tab",
    copy: "Send a sample order from the guest view — no app download or login needed.",
  },
  {
    step: "03",
    title: "Accept & clear on Kitchen",
    copy: "Watch the ticket update in real time from New → Preparing → Ready.",
  },
];

export function PublicDemo({ guest = false }: { guest?: boolean }) {
  const { session } = useParams<{ session?: string }>();
  const router = useRouter();
  const [stage, setStage] = useState<number | null>(null);
  const [qrImage, setQrImage] = useState("");
  const [busy, setBusy] = useState(false);
  const [expired, setExpired] = useState(false);
  const [error, setError] = useState("");
  const revision = useRef(0);
  const acting = useRef(false);
  const path = `/public/demo/${session}`;
  const guestLink = `/demo/${session}/guest`;

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    let timer: number;
    async function refresh() {
      if (acting.current) {
        timer = window.setTimeout(refresh, 1500);
        return;
      }
      const requestRevision = revision.current;
      try {
        const result = await api<{ stage: number }>(path, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]) });
        if (!controller.signal.aborted && revision.current === requestRevision) setStage(result.stage);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 404) {
          setExpired(true);
          return;
        }
      }
      if (!controller.signal.aborted) timer = window.setTimeout(refresh, 1500);
    }
    void refresh();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [path, session]);

  useEffect(() => {
    if (!session || guest) return;
    let current = true;
    void QRCode.toDataURL(new URL(guestLink, window.location.origin).href, { width: 280, margin: 3 })
      .then((image) => { if (current) setQrImage(image); })
      .catch(() => undefined);
    return () => { current = false; };
  }, [guest, guestLink, session]);

  async function takeAction() {
    if (acting.current) return;
    acting.current = true;
    revision.current++;
    setBusy(true);
    setError("");
    try {
      if (!session) {
        const { id } = await api<{ id: string }>("/public/demo", { method: "POST", signal: AbortSignal.timeout(8000) });
        router.push(`/demo/${id}`);
      } else {
        const result = await api<{ stage: number }>(path, { method: "PATCH", json: { from: stage }, signal: AbortSignal.timeout(8000) });
        setStage(result.stage);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "The demo could not be reached. Try again.");
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen text-[var(--ink)]">
      <header className="border-b border-[var(--rule)] bg-[var(--paper)]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4">
          <BrandLink />
          <div className="flex items-center gap-3">
            <Link href="/login" className="text-sm font-semibold hover:underline">
              Sign in
            </Link>
            <Link href="/signup" className="btn btn-chili min-h-10 px-4">
              Start 45-day trial
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10 sm:py-14">
        <p className="inline-flex items-center gap-2 rounded-full border border-[var(--rule)] bg-[var(--ticket)] px-3 py-1 text-xs font-semibold text-[var(--chili-dark)]">
          <span className="h-2 w-2 rounded-full bg-[var(--sage)]" aria-hidden="true" />
          Interactive Sandbox · No Account Needed
        </p>

        <h1 className="display mt-4 text-4xl tracking-tight sm:text-5xl">
          {guest ? "Table 4 sample menu" : "Try QR ordering live"}
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-7 text-[var(--ink-soft)]">
          {guest
            ? "Send a sample meal to the demo kitchen. No payment or account needed."
            : "Send a sample order from your phone and watch the kitchen screen update in real time — or test the entire flow right from this browser."}
        </p>

        {expired ? (
          <div className="card mt-8 max-w-lg p-6">
            <p role="status" className="font-semibold">This demo session has ended.</p>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">Start a fresh session to test Table 4 QR ordering again.</p>
            <Link href="/demo" className="btn btn-chili mt-4">Start a new demo</Link>
          </div>
        ) : !session ? (
          <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <section className="card p-6 sm:p-8">
              <h2 className="display text-2xl">Launch live Table 4 sandbox</h2>
              <p className="mt-2 text-sm leading-6 text-[var(--ink-soft)]">
                We&apos;ll generate a live QR code for Table 4 alongside a synced Kitchen screen so you can feel the exact speed of OrderNFlow.
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  className="btn btn-chili min-h-11 px-6 text-base"
                  disabled={busy}
                  onClick={takeAction}
                >
                  {busy ? "Opening…" : "Open demo kitchen"}
                </button>
                <Link href="/login" className="btn btn-ghost min-h-11 px-5">
                  Try full Harbour &amp; Rye demo
                </Link>
              </div>

              <div className="mt-6 border-t border-[var(--rule)] pt-5">
                <p className="text-xs text-[var(--ink-soft)]">
                  Ready to use your own menu?{" "}
                  <Link href="/signup" className="font-semibold text-[var(--ink)] underline">
                    Set up your own restaurant (45-day free trial)
                  </Link>
                </p>
              </div>
            </section>

            <aside className="rounded-2xl border border-[#3a3129] bg-[var(--board)] p-6 text-[var(--ticket)] shadow-[var(--shadow)]">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#c9b89a]">
                How this demo works
              </p>
              <ol className="mt-4 space-y-4">
                {demoHighlights.map((item) => (
                  <li key={item.step} className="flex items-start gap-3">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--chili)] text-xs font-bold text-white">
                      {item.step}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{item.title}</p>
                      <p className="mt-0.5 text-xs leading-5 text-[#e4d7c5]">{item.copy}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </aside>
          </div>
        ) : (
          <div className={`mt-8 grid gap-5 ${guest ? "max-w-xl" : "sm:grid-cols-2"}`}>
            {!guest && (
              <section className="card p-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--chili-dark)]">Step 1 · Guest phone</p>
                <h2 className="display mt-1 text-2xl">Guest QR</h2>
                <p className="mt-2 text-sm text-[var(--ink-soft)]">
                  Scan this on your phone to send the sample order to the kitchen screen.
                </p>
                {qrImage && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrImage}
                    width={160}
                    height={160}
                    className="mt-4 rounded-xl border border-[var(--rule)] bg-white p-1"
                    alt="Scan to open the sample guest menu"
                  />
                )}
                <div className="mt-4">
                  <Link href={guestLink} target="_blank" rel="noreferrer" className="btn btn-ghost min-h-10 px-4">
                    Open guest menu in a new tab ↗
                  </Link>
                </div>
              </section>
            )}
            <section className="card p-6">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--sage)]">
                {guest ? "Table 4 · Order" : "Step 2 · Live KDS"}
              </p>
              <h2 className="display mt-1 text-2xl">{guest ? "Sample order" : "Kitchen screen"}</h2>
              <p role="status" className="mt-3 inline-block rounded-full bg-[var(--paper-2)] px-3 py-1 text-sm font-semibold">
                {stage === null ? "Connecting…" : statusLabels[stage]}
              </p>
              {(guest || (stage !== null && stage > 0)) && (
                <ul className="mt-4 space-y-2 rounded-xl border border-[var(--rule)] bg-white p-3.5 text-sm">
                  <li className="flex justify-between">
                    <span>1 × Grilled halloumi</span>
                    <span className="text-xs text-[var(--ink-soft)]">Side dressing</span>
                  </li>
                  <li className="flex justify-between">
                    <span>2 × Lemon sodas</span>
                    <span className="text-xs text-[var(--ink-soft)]">1 no ice</span>
                  </li>
                </ul>
              )}
              {stage !== null && (!guest || stage === 0) && (
                <button type="button" className="btn btn-chili mt-5 min-h-11 px-5" disabled={busy} onClick={takeAction}>
                  {busy ? "Updating…" : guest ? "Send sample order" : kitchenActions[stage]}
                </button>
              )}
            </section>
          </div>
        )}

        {error && <p className="mt-4 text-sm text-[var(--chili-dark)]" role="alert">{error}</p>}

        {!guest && session && (
          <div className="mt-10 border-t border-[var(--rule)] pt-6">
            <Link href="/signup" className="text-sm font-semibold underline">
              Set up your own restaurant (45-day free trial) →
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}
