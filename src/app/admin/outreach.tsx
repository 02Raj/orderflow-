"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  emailHtml,
  emailSearchLinks,
  gmailComposeUrl,
  instagramHandle,
  instagramMessage,
  whatsappMessage,
  whatsappUrl,
  LEAD_STATUSES,
  MAX_STEPS,
  SEQUENCE_STOPPED,
  withFooter,
  wordCount,
  type LeadStatus,
  type OutreachSettings,
} from "@/lib/outreach";

type Message = { id: string; step: number; toEmail: string; subject: string; body: string; status: "draft" | "sent"; model: string | null; createdAt: string; sentAt: string | null };
type Lead = {
  id: string; name: string; category: string | null; address: string | null; city: string | null; countryCode: string | null;
  phone: string | null; website: string | null; email: string | null; otherEmails: string[]; rating: number | null; reviewCount: number | null;
  mapsUrl: string | null; searchQuery: string | null; fitScore: number; status: LeadStatus; notes: string | null; touches: number;
  lastContactedAt: string | null; nextFollowUpAt: string | null; createdAt: string; messages: Message[];
};
type Stats = Record<"sentToday" | "sentTotal" | "sentWeek" | "leads" | "withEmail" | "queue" | "contacted" | "replied" | "interested" | "demos" | "trials" | "won" | "optedOut" | "followUpsDue" | "drafts", number>;
type Overview = { settings: OutreachSettings; stats: Stats; pipeline: { status: LeadStatus; count: number }[]; config: { leadSearch: boolean; mapsSearch: boolean; mapsMaxPlaces: number; writer: boolean; model: string | null; emailFrom: string | null }; trialDays: number };
type LeadPage = { view: string; page: number; hasNext: boolean; leads: Lead[] };

class RequestError extends Error { constructor(message: string, readonly status: number) { super(message); } }
async function call<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const response = await fetch(`/api/admin/outreach/${path}`, {
    ...rest,
    cache: "no-store",
    headers: json === undefined ? rest.headers : { "Content-Type": "application/json" },
    body: json === undefined ? rest.body : JSON.stringify(json),
  });
  const data = await response.json().catch((failure) => {
    if (rest.signal?.aborted) throw failure;
    return {};
  });
  if (!response.ok) throw new RequestError(data.message ?? "Request failed.", response.status);
  return data as T;
}

const VIEWS: [string, string][] = [
  ["queue", "Ready to email"],
  ["followups", "Follow-ups due"],
  ["drafts", "Drafts"],
  ["walkin", "No email: call or visit"],
  ["all", "All leads"],
];
const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "New", contacted: "Contacted", replied: "Replied", interested: "Interested", demo: "Demo booked",
  trial: "On trial", won: "Paying", lost: "Not interested", opted_out: "Opted out", skipped: "Skipped",
};
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const day = (date: string | null) => (date ? new Date(date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");

export function OutreachWorkspace({ onSignedOut }: { onSignedOut: () => void }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [page, setPage] = useState<LeadPage | null>(null);
  const [view, setView] = useState("queue");
  const [pageNo, setPageNo] = useState(1);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const fail = useCallback((failure: unknown) => {
    if (failure instanceof RequestError && failure.status === 401) onSignedOut();
    else setError(failure instanceof Error ? failure.message : "Something went wrong.");
  }, [onSignedOut]);
  const reload = () => setRefresh((value) => value + 1);
  const onMapsDone = useCallback((message: string) => {
    setError("");
    setNotice(message);
    setRefresh((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ view, q: query, page: String(pageNo) });
    Promise.all([
      call<Overview>("overview", { signal: controller.signal }),
      call<LeadPage>(`leads?${params}`, { signal: controller.signal }),
    ]).then(([nextOverview, nextPage]) => {
      setOverview(nextOverview);
      setPage(nextPage);
      if (!nextOverview.settings.senderName || !nextOverview.settings.postalAddress) setShowSettings(true);
    }).catch((failure) => { if (!controller.signal.aborted) fail(failure); });
    return () => controller.abort();
  }, [view, query, pageNo, refresh, fail]);

  async function run<T>(key: string, fn: () => Promise<T>, message?: string | ((result: T) => string)) {
    setBusy(key); setError(""); setNotice("");
    try {
      const result = await fn();
      if (message) setNotice(typeof message === "string" ? message : message(result));
      reload();
      return result;
    } catch (failure) {
      fail(failure);
      return null;
    } finally {
      setBusy(null);
    }
  }

  if (!overview || !page) {
    return <div className="grid min-h-64 place-items-center text-slate-500">{error || "Loading outreach…"}</div>;
  }
  const { stats, settings, config } = overview;
  const setupMissing = [
    !config.writer && "RAPIDROUTER_API_KEY (email drafts)",
    !config.mapsSearch && !config.leadSearch && "APIFY_API_TOKEN or RAPIDROUTER_API_KEY (lead search)",
    (!settings.senderName || !settings.postalAddress) && "your name and postal address (Settings below)",
  ].filter(Boolean);

  return <div className="space-y-6">
    {error && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    {notice && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">{notice}</div>}
    {setupMissing.length > 0 && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800"><strong>Setup needed:</strong> {setupMissing.join(" · ")}. See docs/OUTREACH.md.</div>}

    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Metric label="Sent today" value={`${stats.sentToday} / ${settings.dailyCap}`} detail={`${stats.sentWeek} this week · ${stats.sentTotal} total`} tone={stats.sentToday >= settings.dailyCap ? "amber" : "blue"}/>
      <Metric label="Follow-ups due" value={stats.followUpsDue} detail={`${stats.drafts} drafts waiting`} tone={stats.followUpsDue ? "amber" : "slate"}/>
      <Metric label="Reply rate" value={`${pct(stats.replied, stats.contacted)}%`} detail={`${stats.replied} replied of ${stats.contacted} contacted`} tone="green"/>
      <Metric label="Demos" value={stats.demos} detail={`${stats.interested} interested`} tone="violet"/>
      <Metric label="Trials → paying" value={`${stats.trials} → ${stats.won}`} detail={`${stats.optedOut} opted out`} tone="green"/>
    </section>

    <BetTracker stats={stats}/>

    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
      <MapsLeads disabled={!config.mapsSearch} maxPlaces={config.mapsMaxPlaces} onDone={onMapsDone} onError={fail}/>
      <FindLeads busy={busy === "search"} disabled={!config.leadSearch} onSearch={(input) => run("search", () => call<{ found: number; added: number; duplicates: number; suppressed: number; withEmail: number }>("search", { method: "POST", json: input }), (r) => `Found ${r.found} venues. Added ${r.added} new, skipped ${r.duplicates} duplicates. Review sources and add verified emails manually.`)}/>
      </div>
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <button onClick={() => setShowSettings((value) => !value)} className="flex w-full items-center justify-between text-left font-bold">Sender settings <span className="text-sm font-semibold text-blue-600">{showSettings ? "Hide" : "Edit"}</span></button>
        {!showSettings ? <p className="mt-2 text-sm text-slate-500">{settings.senderName || "No name"} · {settings.gmailAccount || "default Gmail account"} · cap {settings.dailyCap}/day · model {config.model ?? "not set"}</p>
          : <SettingsForm settings={settings} trialDays={overview.trialDays} busy={busy === "settings"} onSave={(next) => run("settings", () => call("settings", { method: "PUT", json: next }), "Settings saved.")}/>}
      </section>
    </div>

    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1">{VIEWS.map(([value, label]) => <button key={value} onClick={() => { setView(value); setPageNo(1); }} className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${view === value ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label}{value === "followups" && stats.followUpsDue ? ` (${stats.followUpsDue})` : value === "queue" ? ` (${stats.queue})` : ""}</button>)}
          <select value={VIEWS.some(([value]) => value === view) ? "" : view} onChange={(e) => { if (e.target.value) { setView(e.target.value); setPageNo(1); } }} className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm">
            <option value="">By status…</option>{LEAD_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}
          </select>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); setPageNo(1); }} className="flex gap-2"><input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, city, email" className="h-9 w-64 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm"/><button className="h-9 rounded-lg bg-slate-900 px-3 text-sm font-semibold text-white">Search</button></form>
      </div>
      {!page.leads.length ? <p className="grid min-h-48 place-items-center p-6 text-center text-sm text-slate-500">{view === "queue" ? "No leads ready. Find venues above, review their sources, and add verified emails from the call-or-visit list." : view === "followups" ? "No follow-ups due today." : "Nothing here."}</p>
        : <div className="divide-y divide-slate-100">{page.leads.map((lead) => <LeadCard key={lead.id} lead={lead} settings={settings} busy={busy} run={run} canDraft={config.writer} emailFrom={config.emailFrom} trialDays={overview.trialDays}/>)}</div>}
      <div className="flex justify-between border-t border-slate-100 px-5 py-3"><span className="text-sm text-slate-500">Page {page.page}</span><div className="flex gap-2"><button disabled={pageNo <= 1} onClick={() => setPageNo(pageNo - 1)} className="rounded-lg border px-3 py-1.5 text-sm font-semibold disabled:opacity-40">Previous</button><button disabled={!page.hasNext} onClick={() => setPageNo(pageNo + 1)} className="rounded-lg border px-3 py-1.5 text-sm font-semibold disabled:opacity-40">Next</button></div></div>
    </section>
  </div>;
}

function Metric({ label, value, detail, tone }: { label: string; value: string | number; detail: string; tone: "blue" | "green" | "amber" | "violet" | "slate" }) {
  const bar = { blue: "bg-blue-500", green: "bg-emerald-500", amber: "bg-amber-500", violet: "bg-violet-500", slate: "bg-slate-300" }[tone];
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><span className={`block h-1 w-8 rounded-full ${bar}`}/><p className="mt-3 text-sm font-semibold text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold tabular-nums">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></div>;
}

/** The 90-day continue / pivot / stop test from docs/STRATEGY.md. */
function BetTracker({ stats }: { stats: Stats }) {
  const goals = [
    { label: "Emails sent", value: stats.sentTotal, target: 100 },
    { label: "Demos", value: stats.demos, target: 10 },
    { label: "Venues on trial", value: stats.trials, target: 3 },
    { label: "Paying", value: stats.won, target: 1 },
  ];
  return <section className="rounded-2xl bg-[#172033] p-5 text-white"><div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-bold">90-day bet</h2><p className="text-xs text-slate-400">Continue at ≥3 venues in live service and ≥1 paid. Stop if 100 emails + 10 demos give zero active trials.</p></div>
    <div className="mt-4 grid gap-4 sm:grid-cols-4">{goals.map((goal) => <div key={goal.label}><div className="flex justify-between text-sm"><span className="text-slate-300">{goal.label}</span><strong>{goal.value} / {goal.target}</strong></div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-emerald-400" style={{ width: `${Math.min(100, pct(goal.value, goal.target))}%` }}/></div></div>)}</div>
  </section>;
}

type MapsStart = { runId: string; maxCostUsd: number; label: string };
type MapsStatus =
  | { state: "running"; status: string }
  | { state: "failed"; status: string; message: string }
  | { state: "done"; usageUsd: number | null; found: number; added: number; duplicates: number; suppressed: number; withEmail: number };

const MAPS_RUN_KEY = "ordernflow:admin-maps-run";
const pricePerPlace = (emails: boolean) => 0.003 + (emails ? 0.0015 : 0);

function savedMapsRun(): MapsStart | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.sessionStorage.getItem(MAPS_RUN_KEY) ?? "null") as MapsStart | null;
  } catch {
    return null;
  }
}

/** Google Maps search via Apify: starts a capped paid run, polls it, then imports the places as leads. */
function MapsLeads({ disabled, maxPlaces, onDone, onError }: { disabled: boolean; maxPlaces: number; onDone: (message: string) => void; onError: (failure: unknown) => void }) {
  const [places, setPlaces] = useState(20);
  const [emails, setEmails] = useState(true);
  const [active, setActive] = useState<MapsStart | null>(savedMapsRun);
  const [elapsed, setElapsed] = useState(0);
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    const started = Date.now();
    const finish = () => {
      window.sessionStorage.setItem(MAPS_RUN_KEY, "null");
      setActive(null);
    };
    async function poll(run: MapsStart) {
      while (!stopped) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        if (stopped) return;
        setElapsed(Math.round((Date.now() - started) / 1000));
        try {
          const status = await call<MapsStatus>(`maps-search/${run.runId}`);
          if (status.state === "running") continue;
          finish();
          if (status.state === "failed") onError(new Error(status.message));
          else onDone(`Google Maps: ${status.found} places found, ${status.added} new leads added (${status.withEmail} with an email), ${status.duplicates} already known${status.suppressed ? `, ${status.suppressed} opted out` : ""}.${status.usageUsd ? ` Cost about $${status.usageUsd}.` : ""}`);
          return;
        } catch (failure) {
          finish();
          onError(failure);
          return;
        }
      }
    }
    void poll(active);
    return () => { stopped = true; };
  }, [active, onDone, onError]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setStarting(true);
    try {
      const run = await call<MapsStart>("maps-search", { method: "POST", json: {
        searchTerm: String(form.get("searchTerm") ?? ""),
        location: String(form.get("location") ?? ""),
        limit: places,
        minRating: String(form.get("minRating") ?? "any"),
        enrichContacts: emails,
      } });
      window.sessionStorage.setItem(MAPS_RUN_KEY, JSON.stringify(run));
      setElapsed(0);
      setActive(run);
    } catch (failure) {
      onError(failure);
    } finally {
      setStarting(false);
    }
  }

  const maxCost = Math.ceil(places * pricePerPlace(emails) * 100 - 1e-9) / 100;
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <h2 className="font-bold">Find venues on Google Maps</h2>
    <p className="mt-1 text-sm text-slate-500">Apify searches Google Maps and each venue&apos;s own website, then adds the places to your leads with phone, website, rating, reviews, Instagram link and any info@-style email. Paid per place; every run has a hard cost cap. Personal emails are left out.</p>
    {disabled ? <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Add APIFY_API_TOKEN to the server environment to turn this on.</p> : null}
    <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-semibold">What<input name="searchTerm" required minLength={2} maxLength={80} defaultValue="cafe" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"/></label>
      <label className="text-sm font-semibold">Where<input name="location" required minLength={3} maxLength={160} placeholder="Al Barsha, Dubai, United Arab Emirates" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"/></label>
      <label className="text-sm font-semibold">Places (max {maxPlaces})<input name="places" type="number" min={1} max={maxPlaces} value={places} onChange={(e) => setPlaces(Math.min(maxPlaces, Math.max(1, Number(e.target.value) || 1)))} className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"/></label>
      <label className="text-sm font-semibold">Lowest rating<select name="minRating" defaultValue="any" className="mt-1 h-10 w-full rounded-lg border border-slate-300 px-2 text-sm font-normal"><option value="any">Any</option><option value="3.5">3.5+</option><option value="4">4+</option><option value="4.5">4.5+</option></select></label>
      <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" checked={emails} onChange={(e) => setEmails(e.target.checked)}/> Read venue websites for emails and Instagram links</label>
      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
        <p className="text-xs text-slate-500">Max cost this run: <strong>${maxCost.toFixed(2)}</strong> (Apify Free plan prices; paid plans are lower)</p>
        <button disabled={disabled || starting || Boolean(active)} className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-bold text-white disabled:opacity-50">
          {active ? `Searching… ${elapsed}s` : starting ? "Starting…" : "Search Google Maps"}
        </button>
      </div>
    </form>
    {active ? <p role="status" className="mt-3 text-sm text-slate-600">Running “{active.label}”. Usually 1–5 minutes. You can keep working; results are added when it finishes.</p> : null}
  </section>;
}

function FindLeads({ busy, disabled, onSearch }: { busy: boolean; disabled: boolean; onSearch: (input: { query: string; region: string; limit: number }) => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSearch({ query: String(form.get("query") ?? ""), region: String(form.get("region") ?? ""), limit: Number(form.get("limit") ?? 10) });
  }
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><h2 className="font-bold">Find restaurants</h2><p className="mt-1 text-sm text-slate-500">Rapid Router web search finds cited venue suggestions. Check each source and add a verified email yourself. Narrow searches give better leads. Web search uses paid model credits.</p>
    <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_90px_90px_auto]">
      <input name="query" required minLength={3} maxLength={160} placeholder="independent cafes in Shoreditch, London" className="h-10 rounded-lg border border-slate-300 px-3 text-sm"/>
      <input name="region" maxLength={2} placeholder="gb" title="Two-letter country code" className="h-10 rounded-lg border border-slate-300 px-3 text-sm lowercase"/>
      <select name="limit" defaultValue="10" className="h-10 rounded-lg border border-slate-300 px-2 text-sm"><option value="5">5</option><option value="10">10</option></select>
      <button disabled={busy || disabled} className="h-10 rounded-lg bg-blue-600 px-4 text-sm font-bold text-white disabled:opacity-50">{busy ? "Searching… (up to 1 min)" : "Find leads"}</button>
    </form>
  </section>;
}

function SettingsForm({ settings, trialDays, busy, onSave }: { settings: OutreachSettings; trialDays: number; busy: boolean; onSave: (next: OutreachSettings) => void }) {
  const [draft, setDraft] = useState(settings);
  const field = (key: keyof OutreachSettings, label: string, hint?: string, multiline = false) => <label className="block text-sm font-semibold text-slate-700">{label}
    {multiline ? <textarea value={String(draft[key])} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} rows={3} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"/>
      : <input value={String(draft[key])} onChange={(e) => setDraft({ ...draft, [key]: key === "dailyCap" ? Number(e.target.value) : e.target.value })} type={key === "dailyCap" ? "number" : "text"} className="mt-1 h-9 w-full rounded-lg border border-slate-300 px-3 text-sm font-normal"/>}
    {hint && <span className="mt-1 block text-xs font-normal text-slate-500">{hint}</span>}</label>;
  return <form onSubmit={(e) => { e.preventDefault(); onSave(draft); }} className="mt-4 space-y-3">
    {field("senderName", "Your name", "Signs every email.")}
    {field("senderTitle", "Title")}
    {field("postalAddress", "Postal address", "Required by US CAN-SPAM in every commercial email. A PO box or registered office works.")}
    {field("gmailAccount", "Your Gmail (replies)", "Replies to portal-sent emails go here. Also picks the account for Open in Gmail.")}
    {field("dailyCap", "Daily cap", "25–40 per mailbox is the safe range. A new domain needs warm-up first.")}
    {field("offer", "Offer", `Blank uses: "${trialDays}-day free trial, no card needed, and I set it up with you."`)}
    {field("extraContext", "Extra context for the writer", "Proof points, a customer quote, local angle. Facts only: the writer repeats them.", true)}
    <button disabled={busy} className="w-full rounded-lg bg-slate-900 py-2 text-sm font-bold text-white disabled:opacity-50">{busy ? "Saving…" : "Save settings"}</button>
  </form>;
}

type Run = <T>(key: string, fn: () => Promise<T>, message?: string | ((result: T) => string)) => Promise<T | null>;

function LeadCard({ lead, settings, busy, run, canDraft, emailFrom, trialDays }: { lead: Lead; settings: OutreachSettings; busy: string | null; run: Run; canDraft: boolean; emailFrom: string | null; trialDays: number }) {
  const draft = lead.messages.find((m) => m.status === "draft") ?? null;
  const sent = lead.messages.filter((m) => m.status === "sent");
  const [notes, setNotes] = useState(lead.notes ?? "");
  const [email, setEmail] = useState(lead.email ?? "");
  const [showHistory, setShowHistory] = useState(false);
  const stopped = SEQUENCE_STOPPED.has(lead.status);
  const nextStep = lead.touches + 1;
  const due = lead.nextFollowUpAt && new Date(lead.nextFollowUpAt) <= new Date();
  const update = (patch: Record<string, unknown>, message: string) => run(`lead-${lead.id}`, () => call(`leads/${lead.id}`, { method: "PATCH", json: patch }), message);
  const handle = instagramHandle(lead.notes);
  const intro = { venue: lead.name, senderName: settings.senderName, offer: settings.offer, trialDays };
  const whatsapp = whatsappUrl(lead.phone, whatsappMessage(intro));
  const [copied, setCopied] = useState(false);
  async function copyDm() {
    await navigator.clipboard.writeText(instagramMessage(intro));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  }

  return <article className="grid gap-4 p-5 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
    <div className="min-w-0 space-y-2 text-sm">
      <div className="flex items-start justify-between gap-2"><h3 className="font-bold text-slate-900">{lead.name}</h3><span title="Fit score" className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${lead.fitScore >= 70 ? "bg-emerald-50 text-emerald-700" : lead.fitScore >= 45 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-500"}`}>{lead.fitScore}</span></div>
      <p className="text-slate-500">{[lead.category, lead.city, lead.countryCode].filter(Boolean).join(" · ")}</p>
      <p className="text-slate-500">{lead.rating !== null ? `★ ${lead.rating}` : "No rating"}{lead.reviewCount !== null ? ` · ${lead.reviewCount} reviews` : ""}</p>
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">{lead.website && <a href={lead.website} target="_blank" rel="noreferrer" className="text-blue-600">Website</a>}{lead.mapsUrl && <a href={lead.mapsUrl} target="_blank" rel="noreferrer" className="text-blue-600">{/(?:maps\.google\.|google\.[a-z.]+\/maps)/.test(lead.mapsUrl) ? "Google Maps" : "Source"}</a>}{lead.phone && <a href={`tel:${lead.phone}`} className="text-blue-600">{lead.phone}</a>}</div>
      {(whatsapp || handle) && <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
        {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer" title="Opens WhatsApp with an intro typed in. Edit it, then send it yourself." className="rounded-md bg-emerald-600 px-2 py-1 text-white">WhatsApp</a>}
        {handle && <><a href={`https://www.instagram.com/${handle}/`} target="_blank" rel="noreferrer" title="Open their profile to follow them" className="rounded-md border border-pink-200 px-2 py-1 text-pink-700">@{handle}</a>
          <a href={`https://ig.me/m/${handle}`} target="_blank" rel="noreferrer" title="Opens an Instagram DM. Paste the copied intro." className="rounded-md bg-pink-600 px-2 py-1 text-white">DM</a>
          <button type="button" onClick={() => void copyDm()} className="rounded-md border px-2 py-1 text-slate-700">{copied ? "Copied ✓" : "Copy DM text"}</button></>}
      </div>}
      {!lead.email && <p className="text-xs text-slate-500">Find an email: {emailSearchLinks(lead).map((link, i) => <span key={link.url}>{i ? " · " : ""}<a href={link.url} target="_blank" rel="noreferrer" className="font-semibold text-blue-600">{link.label}</a></span>)}</p>}
      <form onSubmit={(e) => { e.preventDefault(); void update({ email: email.trim() || null }, "Email updated."); }} className="flex gap-1"><input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Add an email" className="h-8 min-w-0 flex-1 rounded-md border border-slate-200 px-2 text-xs"/>{email !== (lead.email ?? "") && <button className="rounded-md border px-2 text-xs font-semibold">Save</button>}</form>
      {lead.otherEmails.length > 0 && <p className="text-xs text-slate-400">Also: {lead.otherEmails.join(", ")}</p>}
      <div className="flex items-center gap-2"><select value={lead.status} disabled={busy === `lead-${lead.id}`} onChange={(e) => void update({ status: e.target.value }, `${lead.name}: ${STATUS_LABEL[e.target.value as LeadStatus]}.`)} className="h-8 rounded-md border border-slate-200 px-2 text-xs font-semibold">{LEAD_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABEL[status]}</option>)}</select>
        <span className="text-xs text-slate-500">{lead.touches}/{MAX_STEPS} sent{lead.nextFollowUpAt && !stopped ? ` · next ${due ? "due now" : day(lead.nextFollowUpAt)}` : ""}</span></div>
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={() => { if (notes !== (lead.notes ?? "")) void update({ notes }, "Notes saved."); }} rows={2} placeholder="Notes: owner's name, what they said, best time to visit" className="w-full rounded-md border border-slate-200 px-2 py-1.5 text-xs"/>
      <button onClick={() => { if (window.confirm(`Delete ${lead.name}? Opt-outs stay blocked even after deletion.`)) void run(`lead-${lead.id}`, () => call(`leads/${lead.id}`, { method: "DELETE" }), "Lead deleted."); }} className="text-xs font-semibold text-red-600">Delete lead</button>
    </div>

    <div className="min-w-0">
      {draft ? <DraftEditor key={draft.id} draft={draft} lead={lead} settings={settings} busy={busy} run={run} emailFrom={emailFrom}/>
        : stopped ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">Sequence stopped ({STATUS_LABEL[lead.status]}).</p>
        : !lead.email ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No email saved. Check the source, then add a verified email on the left, call, or visit.</p>
        : nextStep > MAX_STEPS ? <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">All {MAX_STEPS} emails sent with no reply. Mark it not interested, or try a call or visit.</p>
        : <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-slate-300 p-4"><button disabled={!canDraft || busy === `draft-${lead.id}`} onClick={() => void run(`draft-${lead.id}`, () => call(`leads/${lead.id}/draft`, { method: "POST" }))} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy === `draft-${lead.id}` ? "Writing…" : nextStep === 1 ? "Write first email" : `Write follow-up ${nextStep - 1}`}</button>{lead.nextFollowUpAt && !due && <span className="text-xs text-amber-700">Follow-up is not due until {day(lead.nextFollowUpAt)}.</span>}</div>}
      {sent.length > 0 && <div className="mt-3"><button onClick={() => setShowHistory((value) => !value)} className="text-xs font-semibold text-slate-500">{showHistory ? "Hide" : "Show"} {sent.length} sent email{sent.length > 1 ? "s" : ""}</button>
        {showHistory && <div className="mt-2 space-y-2">{sent.map((m) => <div key={m.id} className="rounded-lg bg-slate-50 p-3 text-xs"><p className="font-semibold">#{m.step} · {m.subject} <span className="font-normal text-slate-400">· {day(m.sentAt)} · {m.toEmail}</span></p><pre className="mt-1 whitespace-pre-wrap font-sans text-slate-600">{m.body}</pre></div>)}</div>}</div>}
    </div>
  </article>;
}

function DraftEditor({ draft, lead, settings, busy, run, emailFrom }: { draft: Message; lead: Lead; settings: OutreachSettings; busy: string | null; run: Run; emailFrom: string | null }) {
  const [subject, setSubject] = useState(draft.subject);
  const [body, setBody] = useState(draft.body);
  const [preview, setPreview] = useState(false);
  const dirty = subject !== draft.subject || body !== draft.body;
  const full = withFooter(body, settings);
  const save = () => (dirty ? call(`messages/${draft.id}`, { method: "PATCH", json: { subject, body } }) : Promise.resolve());

  async function openGmail() {
    // Open synchronously so the browser does not treat it as a pop-up.
    const tab = window.open("about:blank", "_blank");
    try { await save(); } catch { /* the edited text still goes into Gmail */ }
    const url = gmailComposeUrl({ to: draft.toEmail, subject, body: full, account: settings.gmailAccount || undefined });
    if (tab) tab.location.replace(url); else window.location.assign(url);
  }

  return <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span><strong className="text-slate-700">{draft.step === 1 ? "First email" : `Follow-up ${draft.step - 1}`}</strong> to {draft.toEmail}</span><span>{wordCount(body)} words · {draft.model ?? "edited"}</span></div>
    <input value={subject} onChange={(e) => setSubject(e.target.value)} className="h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold"/>
    <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-6"/>
    <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-white/70 px-3 py-2 font-sans text-xs text-slate-500">{full.slice(body.trim().length).trim()}</pre>
    <p className="mt-2 text-xs text-slate-500">Read it as the owner would. Fix anything that is not true for {lead.name}.</p>
    {preview && <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-2 text-xs text-slate-500"><p><strong className="text-slate-700">From:</strong> {settings.senderName || "You"} &lt;{emailFrom ?? settings.gmailAccount ?? "your Gmail"}&gt;</p><p><strong className="text-slate-700">To:</strong> {draft.toEmail}</p><p><strong className="text-slate-700">Subject:</strong> {subject}</p></div>
      <div className="px-4 py-3" dangerouslySetInnerHTML={{ __html: emailHtml(full, emailFrom ? "#unsubscribe" : undefined) }}/>
    </div>}
    <div className="mt-3 flex flex-wrap gap-2">
      {emailFrom ? <button disabled={busy === `send-${draft.id}`} onClick={() => { if (window.confirm(`Send this email to ${draft.toEmail} now from ${emailFrom}?`)) void run(`send-${draft.id}`, async () => { await save(); return call<{ sentToday: number; dailyCap: number }>(`messages/${draft.id}/send`, { method: "POST" }); }, (r) => `Email sent to ${draft.toEmail}. ${r.sentToday}/${r.dailyCap} today.`); }} className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{busy === `send-${draft.id}` ? "Sending…" : "Send this email"}</button>
        : <><button onClick={() => void openGmail()} className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-bold text-white">1. Open in Gmail</button>
      <button disabled={busy === `sent-${draft.id}`} onClick={() => void run(`sent-${draft.id}`, async () => { await save(); return call<{ sentToday: number; dailyCap: number }>(`messages/${draft.id}/sent`, { method: "POST" }); }, (r) => `Logged as sent. ${r.sentToday}/${r.dailyCap} today.`)} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-50">2. I sent it</button></>}
      <button onClick={() => setPreview((value) => !value)} className="rounded-lg border bg-white px-3 py-2 text-sm font-semibold">{preview ? "Hide preview" : "Preview"}</button>
      <button onClick={() => void navigator.clipboard.writeText(`${subject}\n\n${full}`)} className="rounded-lg border bg-white px-3 py-2 text-sm font-semibold">Copy</button>
      {dirty && <button onClick={() => void run(`save-${draft.id}`, save, "Draft saved.")} className="rounded-lg border bg-white px-3 py-2 text-sm font-semibold">Save edits</button>}
      <button disabled={busy === `draft-${lead.id}`} onClick={() => void run(`draft-${lead.id}`, () => call(`leads/${lead.id}/draft`, { method: "POST" }))} className="rounded-lg border bg-white px-3 py-2 text-sm font-semibold disabled:opacity-50">{busy === `draft-${lead.id}` ? "Rewriting…" : "Rewrite"}</button>
      <button onClick={() => void run(`discard-${draft.id}`, () => call(`messages/${draft.id}`, { method: "DELETE" }), "Draft discarded.")} className="rounded-lg px-3 py-2 text-sm font-semibold text-red-600">Discard</button>
    </div>
  </div>;
}
