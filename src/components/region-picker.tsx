"use client";

import { useId, useSyncExternalStore } from "react";
import { Icons } from "@/components/icons";
import { DEFAULT_REGION_ID, REGIONS, getRegion, isRegionId, type Region, type RegionId } from "@/lib/marketing-regions";

const STORAGE_KEY = "ordernflow:preview-region";
const listeners = new Set<() => void>();
let memoryRegion: RegionId | null = null;

function readRegion(): RegionId {
  if (memoryRegion) return memoryRegion;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isRegionId(stored)) return stored;
  } catch {
    // Storage can be blocked (private mode, embedded browsers): fall back to the default.
  }
  return DEFAULT_REGION_ID;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      memoryRegion = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function setPreviewRegion(id: RegionId) {
  memoryRegion = id;
  try {
    window.localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Keep the in-memory choice only.
  }
  listeners.forEach((listener) => listener());
}

/** The sample region chosen anywhere on the marketing site. Renders the default on the server. */
export function useRegion(): Region {
  const id = useSyncExternalStore(subscribe, readRegion, () => DEFAULT_REGION_ID);
  return getRegion(id);
}

export function RegionPicker({ tone = "light", label = "Preview in" }: { tone?: "light" | "dark"; label?: string }) {
  const region = useRegion();
  const id = useId();
  const dark = tone === "dark";

  return (
    <div
      className={`relative inline-flex min-h-10 max-w-full items-center gap-2 rounded-full border py-1.5 pl-3 pr-9 text-sm transition focus-within:ring-2 ${
        dark
          ? "border-[#51453b] bg-[#211b16] text-[var(--ticket)] focus-within:ring-[#edb39f] hover:border-[#7a6a5a]"
          : "border-[var(--rule)] bg-[var(--ticket)] text-[var(--ink)] shadow-[var(--shadow-sm)] focus-within:ring-[var(--ink)] hover:border-[var(--ink-soft)]"
      }`}
    >
      <Icons.globe size={16} className={`shrink-0 ${dark ? "text-[#edb39f]" : "text-[var(--sage)]"}`} />
      <label htmlFor={id} className={`shrink-0 text-xs font-medium ${dark ? "text-[#c9b89a]" : "text-[var(--ink-soft)]"}`}>
        {label}
      </label>
      <span className="min-w-0 truncate font-semibold" aria-hidden="true">
        {region.label}
      </span>
      <Icons.chevronDown size={14} className="pointer-events-none absolute right-3.5" />
      <select
        id={id}
        value={region.id}
        onChange={(event) => {
          if (isRegionId(event.target.value)) setPreviewRegion(event.target.value);
        }}
        className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
      >
        {REGIONS.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label} — {r.city}
          </option>
        ))}
      </select>
    </div>
  );
}
