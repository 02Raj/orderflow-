"use client";

import { useState } from "react";
import { TIP_PRESETS_BP, tipFor } from "@/lib/tax";

/** Quick tip presets (on the pre-tax amount), a custom amount, or no tip. Reports the tip in minor units. */
export function TipPicker({
  baseMinor,
  value,
  onChange,
  money,
  disabled = false,
}: {
  baseMinor: number;
  value: number;
  onChange: (tipMinor: number) => void;
  money: (minor: number) => string;
  disabled?: boolean;
}) {
  const [custom, setCustom] = useState(false);
  const chip = (active: boolean) =>
    `min-h-10 rounded-full border px-3 text-sm ${active ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--rule)] bg-white"}`;
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-sm font-semibold">Add a tip?</legend>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={chip(!custom && value === 0)} onClick={() => { setCustom(false); onChange(0); }}>No tip</button>
        {TIP_PRESETS_BP.map((bp) => {
          const amount = tipFor(baseMinor, bp);
          return (
            <button key={bp} type="button" aria-label={`${bp / 100}% tip, ${money(amount)}`}
              className={chip(!custom && value === amount && amount > 0)} onClick={() => { setCustom(false); onChange(amount); }}>
              {bp / 100}%
            </button>
          );
        })}
        <button type="button" className={chip(custom)} onClick={() => setCustom(true)}>Custom</button>
      </div>
      {custom ? (
        <label className="block text-sm">Tip amount
          <input className="field mt-1" type="number" min={0} step="0.01" inputMode="decimal" autoFocus
            defaultValue={value ? value / 100 : ""}
            onChange={(event) => onChange(Math.max(0, Math.round(Number(event.target.value || 0) * 100)) || 0)} />
        </label>
      ) : null}
      {value > 0 ? <p className="text-xs text-[var(--ink-soft)]">Tip {money(value)}</p> : null}
    </fieldset>
  );
}

/** Uncontrolled tip picker for plain forms: submits the tip as a hidden `tipMinor` field. */
export function TipField({ baseMinor, initial = 0, money }: { baseMinor: number; initial?: number; money: (minor: number) => string }) {
  const [tip, setTip] = useState(initial);
  return (
    <>
      <TipPicker baseMinor={baseMinor} value={tip} onChange={setTip} money={money} />
      <input type="hidden" name="tipMinor" value={tip} />
    </>
  );
}
