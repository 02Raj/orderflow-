export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

export interface OpeningWindow {
  opens: string;
  closes: string;
}

export interface OrderingSchedule {
  weekly: OpeningWindow[][] | null;
  closedDates: string[];
}

export const EMPTY_SCHEDULE: OrderingSchedule = { weekly: null, closedDates: [] };

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function validDate(date: unknown): date is string {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(date);
}

function validWindow(window: unknown): window is OpeningWindow {
  if (!window || typeof window !== "object" || !("opens" in window) || !("closes" in window)) return false;
  return typeof window.opens === "string" && TIME.test(window.opens) &&
    typeof window.closes === "string" && TIME.test(window.closes) &&
    (window.opens !== window.closes || window.opens === "00:00");
}

export function isOrderingSchedule(value: unknown): value is OrderingSchedule {
  if (!value || typeof value !== "object" || !("weekly" in value) || !("closedDates" in value)) return false;
  const { weekly, closedDates } = value;
  return (weekly === null || (Array.isArray(weekly) && weekly.length === WEEKDAYS.length &&
    weekly.every((day) => Array.isArray(day) && day.length <= 2 && day.every(validWindow)))) &&
    Array.isArray(closedDates) && closedDates.length <= 30 && closedDates.every(validDate);
}
