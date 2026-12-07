"use client";

import { FormEvent, useState } from "react";
import { useGuestLanguage } from "@/components/guest-language";
import { guestTag } from "@/lib/guest-language";
import { api } from "@/lib/api";
import { ALLERGENS, DIETARY_TAGS, allergenLabel, dietaryLabel } from "@/lib/allergens";
import type { MenuItem } from "@/lib/types";

/** Owner-facing summary under a dish in the menu editor. */
export function AllergenStatus({ item }: { item: MenuItem }) {
  if (!item.allergensConfirmed) {
    return <p className="text-xs font-semibold text-[var(--chili-dark)]">Allergens not declared</p>;
  }
  return (
    <p className="text-xs text-[var(--ink-soft)]">
      {item.allergens?.length ? `Contains: ${item.allergens.map(allergenLabel).join(", ")}` : "No regulated allergens declared"}
      {item.dietary?.length ? ` · ${item.dietary.map(dietaryLabel).join(", ")}` : ""}
    </p>
  );
}

/** Guest-facing declared allergen information, shown before ordering. */
export function GuestAllergenInfo({ item, requested }: { item: MenuItem; requested: string[] }) {
  const { language, t } = useGuestLanguage();
  const label = (key: string) => guestTag(language, key);
  const conflicts = item.allergensConfirmed ? (item.allergens ?? []).filter((key) => requested.includes(key)) : [];
  return (
    <span className="mt-1.5 block text-xs">
      {item.dietary?.length ? (
        <span className="me-1.5 inline-flex flex-wrap gap-1 align-middle">
          {item.dietary.map((key) => (
            <span key={key} className="rounded-full bg-[#cfe3d6] px-2 py-0.5 font-semibold text-[#1e3d2e]">{label(key)}</span>
          ))}
        </span>
      ) : null}
      {!item.allergensConfirmed ? (
        <span className="text-[var(--ink-soft)]">{t("askAllergens")}</span>
      ) : item.allergens?.length ? (
        <span className="text-[var(--ink-soft)]">{t("contains", { allergens: item.allergens.map(label).join(", ") })}</span>
      ) : (
        <span className="text-[var(--ink-soft)]">{t("noRegulatedAllergens")}</span>
      )}
      {conflicts.length ? (
        <span className="mt-1 block font-semibold text-[var(--chili-dark)]" role="note">
          ⚠ {t("allergyConflict", { allergens: conflicts.map(label).join(", ") })}
        </span>
      ) : null}
    </span>
  );
}

function TagGrid({ name, options, selected }: { name: string; options: readonly { key: string; label: string }[]; selected: string[] }) {
  return (
    <div className="grid gap-1.5 sm:grid-cols-2">
      {options.map((option) => (
        <label key={option.key} className="flex min-h-9 cursor-pointer items-center gap-2 rounded-lg border border-[var(--rule)] bg-white px-2.5 text-sm has-[:checked]:border-[var(--ink)] has-[:checked]:bg-[var(--paper)]">
          <input type="checkbox" name={name} value={option.key} defaultChecked={selected.includes(option.key)} className="accent-[var(--chili)]" />
          {option.label}
        </label>
      ))}
    </div>
  );
}

export function AllergenDialog({
  item,
  token,
  onSaved,
  onClose,
}: {
  item: MenuItem;
  token: string;
  onSaved: (item: MenuItem) => void;
  onClose: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const form = new FormData(event.currentTarget);
      const updated = await api<MenuItem>(`/menu/items/${item.id}`, {
        method: "PATCH",
        token,
        json: { allergens: form.getAll("allergens"), dietary: form.getAll("dietary") },
      });
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save allergen information.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={(node) => { if (node && !node.open) node.showModal(); }}
      onClose={onClose}
      onCancel={(event) => { if (saving) event.preventDefault(); }}
      aria-labelledby="allergen-title"
      className="card fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto p-5 backdrop:bg-black/50"
    >
      <h2 id="allergen-title" className="display text-2xl">Allergens for {item.name}</h2>
      <p className="mt-1 text-sm text-[var(--ink-soft)]">
        Tick every regulated allergen this dish contains, including in sauces, garnishes and cooking oils. Saving confirms the declaration, even with none ticked.
      </p>
      <form className="mt-4 space-y-4" onSubmit={save}>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">The 14 regulated allergens</legend>
          <TagGrid name="allergens" options={ALLERGENS} selected={item.allergens ?? []} />
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Dietary (optional)</legend>
          <TagGrid name="dietary" options={DIETARY_TAGS} selected={item.dietary ?? []} />
        </fieldset>
        <p className="text-xs text-[var(--ink-soft)]">Guests see this before ordering. Staff should still confirm allergen questions in person.</p>
        {error && <p role="alert" className="text-sm text-[var(--chili-dark)]">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <button disabled={saving} className="btn btn-ink">{saving ? "Saving…" : "Confirm allergens"}</button>
          <button type="button" disabled={saving} className="btn btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </dialog>
  );
}

/** Guest-requested allergy alert on kitchen tickets. Distinct from declared dish allergens. */
export function TicketAllergyAlert({ requested, note, print = false }: { requested?: string[]; note?: string | null; print?: boolean }) {
  if (!requested?.length) return null;
  const text = `GUEST ALLERGY: ${requested.map(allergenLabel).join(", ")}${note ? ` — ${note}` : ""}`;
  if (print) return <p className="thermal-note">{text}</p>;
  return (
    <p role="alert" className="mt-3 rounded-lg border-2 border-[var(--chili)] bg-[#fbe9e5] px-3 py-2 text-sm font-bold text-[var(--chili-dark)]">
      ⚠ {text}
    </p>
  );
}

/** Declared allergens for one ticket line, shown only when the guest made an allergy request. */
export function TicketLineAllergens({ declared, requested, print = false }: { declared?: string[] | null; requested?: string[]; print?: boolean }) {
  if (!requested?.length) return null;
  const conflicts = (declared ?? []).filter((key) => requested.includes(key));
  const text = declared == null
    ? "Allergens not declared — check before serving"
    : conflicts.length
      ? `CONTAINS ${conflicts.map(allergenLabel).join(", ").toUpperCase()}`
      : declared.length ? `Contains: ${declared.map(allergenLabel).join(", ")}` : "No regulated allergens declared";
  if (print) return <p>{conflicts.length || declared == null ? `!! ${text}` : text}</p>;
  return (
    <div className={`pl-4 text-xs ${conflicts.length || declared == null ? "font-bold text-[var(--chili-dark)]" : "text-[var(--ink-soft)]"}`}>
      {conflicts.length || declared == null ? "⚠ " : ""}{text}
    </div>
  );
}
