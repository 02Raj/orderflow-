"use client";

import { useState, type FormEvent } from "react";
import { api } from "@/lib/api";
import { EMPTY_SCHEDULE, WEEKDAYS, isOrderingSchedule, type OpeningWindow } from "@/lib/ordering-hours";
import { getToken } from "@/lib/session";
import type { Restaurant } from "@/lib/types";

export function OrderingScheduleEditor({ venue, onSaved }: { venue: Restaurant; onSaved: (venue: Restaurant) => void }) {
  const [schedule, setSchedule] = useState(venue.orderingSchedule ?? EMPTY_SCHEDULE);
  const [closure, setClosure] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const defaultWindow = venue.openingTime && venue.closingTime && venue.openingTime !== venue.closingTime
    ? { opens: venue.openingTime, closes: venue.closingTime } : { opens: "00:00", closes: "00:00" };

  function editDay(day: number, windows: OpeningWindow[]) {
    setSchedule((current) => ({ ...current, weekly: current.weekly?.map((value, index) => index === day ? windows : value) ?? null }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const token = getToken();
    if (!token || saving) return;
    if (!isOrderingSchedule(schedule)) {
      setMessage("Check the times and closure dates. Use midnight to midnight for an all-day window.");
      return;
    }
    setSaving(true);
    setMessage("");
    try {
      const updated = await api<Restaurant>("/restaurant/ordering", {
        token, method: "PATCH", json: { orderingSchedule: schedule },
      });
      onSaved(updated);
      setMessage("Schedule saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save the schedule.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <details className="mt-4 border-t border-[var(--rule)] pt-3">
      <summary className="cursor-pointer text-sm font-semibold">Weekly hours and closures</summary>
      <form onSubmit={save} className="mt-3 space-y-3 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={schedule.weekly !== null} onChange={(event) => {
            const enabled = event.target.checked;
            setSchedule((current) => ({ ...current, weekly: enabled ? WEEKDAYS.map(() => [defaultWindow]) : null }));
          }} /> Use different hours by day
        </label>
        {schedule.weekly && <>
          <p className="text-xs text-[var(--ink-soft)]">These times replace daily hours. Midnight to midnight means open all day.</p>
          {schedule.weekly.map((windows, day) => (
            <fieldset key={WEEKDAYS[day]} className="rounded-xl border border-[var(--rule)] p-3">
              <legend className="px-1 font-semibold">{WEEKDAYS[day]}</legend>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={windows.length > 0} onChange={(event) => editDay(day, event.target.checked ? [defaultWindow] : [])} /> Open
              </label>
              {windows.map((window, index) => (
                <div key={index} className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-xs">{index === 0 ? "Opens" : "Reopens"}
                    <input type="time" className="field mt-1 min-w-0" required value={window.opens}
                      onChange={(event) => editDay(day, windows.map((entry, slot) => slot === index ? { ...entry, opens: event.target.value } : entry))} />
                  </label>
                  <label className="text-xs">Closes
                    <input type="time" className="field mt-1 min-w-0" required value={window.closes}
                      onChange={(event) => editDay(day, windows.map((entry, slot) => slot === index ? { ...entry, closes: event.target.value } : entry))} />
                  </label>
                </div>
              ))}
              {windows.length > 0 && <button type="button" className="mt-2 text-xs font-semibold underline" onClick={() => {
                editDay(day, windows.length === 2 ? windows.slice(0, 1) : [...windows, { opens: "17:00", closes: "22:00" }]);
              }}>{windows.length === 2 ? "Remove second window" : "Add a second window"}</button>}
            </fieldset>
          ))}
        </>}
        <div>
          <label className="block font-semibold">Close on a date
            <input type="date" className="field mt-1" value={closure} onChange={(event) => setClosure(event.target.value)} />
          </label>
          <button type="button" className="mt-2 font-semibold underline" disabled={!closure || schedule.closedDates.includes(closure) || schedule.closedDates.length >= 30} onClick={() => {
            setSchedule((current) => ({ ...current, closedDates: [...current.closedDates, closure].sort() }));
            setClosure("");
          }}>Add closure date</button>
          <ul className="mt-2 space-y-1">
            {schedule.closedDates.map((date) => <li key={date} className="flex justify-between gap-2">
              <time dateTime={date}>{date}</time>
              <button type="button" className="underline" aria-label={`Remove closure on ${date}`}
                onClick={() => setSchedule((current) => ({ ...current, closedDates: current.closedDates.filter((entry) => entry !== date) }))}>Remove</button>
            </li>)}
          </ul>
        </div>
        <button className="btn btn-ink" disabled={saving}>{saving ? "Saving…" : "Save schedule"}</button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  );
}
