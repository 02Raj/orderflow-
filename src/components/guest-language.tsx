"use client";

import { createContext, useContext, useState, useSyncExternalStore, type ReactNode } from "react";
import { detectGuestLanguage, guestLanguages, guestText, isGuestLanguage, type GuestLanguage, type GuestTranslate } from "@/lib/guest-language";

const preferenceKey = "ordernflow:guest-language";
const LanguageContext = createContext<GuestLanguage>("en");

function readLanguage(): GuestLanguage {
  try {
    const saved = window.localStorage.getItem(preferenceKey);
    if (isGuestLanguage(saved)) return saved;
  } catch {
    // Browser storage is optional.
  }
  return detectGuestLanguage(navigator.languages.length ? navigator.languages : [navigator.language]);
}

function subscribe(update: () => void) {
  window.addEventListener("languagechange", update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener("languagechange", update);
    window.removeEventListener("storage", update);
  };
}

function serverLanguage(): GuestLanguage {
  return "en";
}

export function GuestLanguageProvider({ children }: { children: ReactNode }) {
  const detected = useSyncExternalStore(subscribe, readLanguage, serverLanguage);
  const [selected, setSelected] = useState<GuestLanguage | null>(null);
  const language = selected ?? detected;
  return (
    <LanguageContext.Provider value={language}>
      <LanguagePickerContext.Provider value={(next) => {
        setSelected(next);
        try {
          window.localStorage.setItem(preferenceKey, next);
        } catch {
          // The selection still applies to this page.
        }
      }}>
        <div lang={language} dir={language === "ar" ? "rtl" : "ltr"}>{children}</div>
      </LanguagePickerContext.Provider>
    </LanguageContext.Provider>
  );
}

const LanguagePickerContext = createContext<(language: GuestLanguage) => void>(() => {});

export function useGuestLanguage() {
  const language = useContext(LanguageContext);
  const t: GuestTranslate = (key, values) => guestText(language, key, values);
  return { language, t };
}

export function GuestLanguagePicker() {
  const { language, t } = useGuestLanguage();
  const onChange = useContext(LanguagePickerContext);
  return (
    <select
      className="min-h-10 max-w-full rounded-lg border border-[var(--rule)] bg-[var(--ticket)] px-2 text-sm text-[var(--ink)]"
      aria-label={t("language")}
      value={language}
      onChange={(event) => {
        if (isGuestLanguage(event.target.value)) onChange(event.target.value);
      }}
    >
      {Object.entries(guestLanguages).map(([code, label]) => (
        <option key={code} value={code} lang={code}>{label}</option>
      ))}
    </select>
  );
}
