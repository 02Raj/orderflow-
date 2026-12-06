"use client";

import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { getToken, saveSession, type SessionUser } from "@/lib/session";

/** Shared-tablet staff switch: enter a 4-digit PIN to continue as that team member. */
export function PinSwitchDialog({ onClose }: { onClose: () => void }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event?: FormEvent, value = pin) {
    event?.preventDefault();
    const token = getToken();
    if (!token || busy || value.length !== 4) return;
    setBusy(true);
    setError("");
    try {
      const next = await api<{ token: string; user: SessionUser }>("/auth/pin-switch", { method: "POST", token, json: { pin: value } });
      saveSession(next.token, next.user);
      window.location.assign(new URL("/app", window.location.origin));
    } catch (err) {
      setError(err instanceof Error ? err.message : "PIN not recognised.");
      setPin("");
      setBusy(false);
    }
  }

  function press(digit: string) {
    if (busy) return;
    const next = (pin + digit).slice(0, 4);
    setPin(next);
    if (next.length === 4) void submit(undefined, next);
  }

  const key = "min-h-14 rounded-xl border border-[var(--rule)] bg-white text-xl font-semibold active:bg-[var(--paper)]";
  return (
    <dialog
      ref={(node) => { if (node && !node.open) node.showModal(); }}
      onClose={onClose}
      aria-labelledby="pin-switch-title"
      className="card fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-xs p-5 backdrop:bg-black/50"
    >
      <h2 id="pin-switch-title" className="display text-2xl">Switch staff</h2>
      <form onSubmit={submit} className="mt-3">
        <input
          autoFocus value={pin} inputMode="numeric" autoComplete="off" maxLength={4} aria-label="4-digit PIN"
          onChange={(event) => { const value = event.target.value.replace(/\D/g, "").slice(0, 4); setPin(value); if (value.length === 4) void submit(undefined, value); }}
          className="field text-center text-2xl tracking-[0.6em]" type="password" disabled={busy}
        />
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((digit) => (
            <button key={digit} type="button" className={key} onClick={() => press(digit)}>{digit}</button>
          ))}
          <button type="button" className={`${key} text-sm`} onClick={() => setPin(pin.slice(0, -1))}>Del</button>
          <button type="button" className={key} onClick={() => press("0")}>0</button>
          <button type="button" className={`${key} text-sm`} onClick={onClose}>Cancel</button>
        </div>
        {error ? <p role="alert" className="mt-3 text-sm text-[var(--chili-dark)]">{error}</p> : null}
        <p className="mt-3 text-xs text-[var(--ink-soft)]">Owners and managers set PINs on the Staff page.</p>
      </form>
    </dialog>
  );
}
