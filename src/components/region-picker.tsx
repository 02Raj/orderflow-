"use client";

import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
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
  const [open, setOpen] = useState(false);
  const [menuOffset, setMenuOffset] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const positionMenu = useCallback(() => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = Math.min(336, window.innerWidth - 32);
    const left = Math.max(16, Math.min(rect.left, window.innerWidth - menuWidth - 16));
    setMenuOffset(left - rect.left);
  }, []);

  useEffect(() => {
    if (!open) return;
    optionRefs.current[REGIONS.findIndex((item) => item.id === region.id)]?.focus();
    const closeOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    window.addEventListener("resize", positionMenu);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("resize", positionMenu);
    };
  }, [open, region.id, positionMenu]);

  function onOptionsKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const current = optionRefs.current.indexOf(document.activeElement as HTMLButtonElement);
    let next = current;
    if (event.key === "ArrowDown") next = (current + 1) % REGIONS.length;
    else if (event.key === "ArrowUp") next = (current - 1 + REGIONS.length) % REGIONS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = REGIONS.length - 1;
    else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    } else if (event.key === "Tab") {
      setOpen(false);
      return;
    } else return;
    event.preventDefault();
    optionRefs.current[next]?.focus();
  }

  return (
    <div ref={rootRef} className="relative z-30 inline-block max-w-full text-sm">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => {
          if (!open) positionMenu();
          setOpen((value) => !value);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            positionMenu();
            setOpen(true);
          }
        }}
        className={`inline-flex min-h-11 max-w-full items-center gap-2.5 rounded-full border px-3.5 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
          dark
            ? "border-[#51453b] bg-[#211b16] text-[var(--ticket)] hover:border-[#a98b75] focus-visible:outline-[#edb39f]"
            : "border-[var(--rule)] bg-[var(--ticket)] text-[var(--ink)] shadow-[var(--shadow-sm)] hover:border-[var(--ink-soft)] hover:shadow-md focus-visible:outline-[var(--chili)]"
        }`}
      >
        <Icons.globe size={17} className={`shrink-0 ${dark ? "text-[#edb39f]" : "text-[var(--sage)]"}`} />
        <span className={`shrink-0 text-xs font-medium ${dark ? "text-[#c9b89a]" : "text-[var(--ink-soft)]"}`}>{label}</span>
        <span className="min-w-0 truncate font-semibold">{region.label}</span>
        <Icons.chevronDown size={15} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div
          style={{ left: menuOffset }}
          className={`absolute top-full z-50 mt-2 w-[min(21rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border p-1.5 shadow-[0_22px_55px_rgba(27,20,15,0.22)] ${
            dark ? "border-[#51453b] bg-[#211b16] text-[var(--ticket)]" : "border-[var(--rule)] bg-[var(--ticket)] text-[var(--ink)]"
          }`}
        >
          <p className={`px-3 pb-1.5 pt-2 text-[10px] font-bold uppercase tracking-[0.16em] ${dark ? "text-[#c9b89a]" : "text-[var(--ink-soft)]"}`}>
            Choose a location
          </p>
          <div id={id} role="listbox" aria-label={`${label} location`} onKeyDown={onOptionsKeyDown} className="max-h-80 overflow-y-auto">
            {REGIONS.map((item, index) => {
              const selected = item.id === region.id;
              return (
                <button
                  key={item.id}
                  ref={(node) => { optionRefs.current[index] = node; }}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setPreviewRegion(item.id);
                    setOpen(false);
                    triggerRef.current?.focus();
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left outline-none transition ${
                    selected
                      ? dark ? "bg-[#403026] text-[#ffd5c6]" : "bg-[#fff0e8] text-[var(--chili-dark)]"
                      : dark ? "hover:bg-[#342921] focus-visible:bg-[#342921]" : "hover:bg-[var(--paper-2)] focus-visible:bg-[var(--paper-2)]"
                  }`}
                >
                  <span className="min-w-0 flex-1 truncate font-semibold">{item.label}</span>
                  <span className={`shrink-0 text-xs ${selected ? "opacity-80" : dark ? "text-[#c9b89a]" : "text-[var(--ink-soft)]"}`}>{item.city}</span>
                  <span className="w-4 shrink-0">{selected && <Icons.check size={16} />}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
