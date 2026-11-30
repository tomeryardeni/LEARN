/** All "calendar" logic runs in Israel time, whatever the server's time zone is. */
export const TZ = "Asia/Jerusalem";

const ymdFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const hmFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** Local calendar date (YYYY-MM-DD) of an instant. */
export function localDate(at: Date | string = new Date()): string {
  return ymdFormat.format(typeof at === "string" ? new Date(at) : at);
}

/** Local time (HH:MM) of an instant. */
export function localTime(at: Date | string = new Date()): string {
  return hmFormat.format(typeof at === "string" ? new Date(at) : at);
}

function toUtc(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Build a valid YYYY-MM-DD, or null when the parts are not a real date. */
export function makeDate(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return fromUtc(date);
}

export function addDays(day: string, n: number): string {
  const date = toUtc(day);
  date.setUTCDate(date.getUTCDate() + n);
  return fromUtc(date);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: string, to: string): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / 86_400_000);
}

/** 0 = Sunday. */
export function weekday(day: string): number {
  return toUtc(day).getUTCDay();
}

const longDay = new Intl.DateTimeFormat("he-IL", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
});
const shortDay = new Intl.DateTimeFormat("he-IL", {
  timeZone: "UTC",
  day: "numeric",
  month: "numeric",
  year: "2-digit",
});
const weekdayOnly = new Intl.DateTimeFormat("he-IL", {
  timeZone: "UTC",
  weekday: "long",
});

/** "יום שני, 30 בנובמבר" */
export function formatLongDay(day: string): string {
  return longDay.format(toUtc(day));
}

/** "30.11.26" */
export function formatShortDay(day: string): string {
  return shortDay.format(toUtc(day));
}

export function formatWeekday(day: string): string {
  return weekdayOnly.format(toUtc(day));
}

/** "היום", "מחר", "בעוד 5 ימים", "לפני 3 ימים" */
export function relativeDay(day: string, today: string): string {
  const n = diffDays(today, day);
  if (n === 0) return "היום";
  if (n === 1) return "מחר";
  if (n === 2) return "מחרתיים";
  if (n === -1) return "אתמול";
  if (n > 0) return `בעוד ${n} ימים`;
  return `לפני ${-n} ימים`;
}

/** Short stamp for a message list: time today, otherwise the date. */
export function formatStamp(iso: string, today: string): string {
  const day = localDate(iso);
  if (day === today) return localTime(iso);
  if (diffDays(day, today) === 1) return "אתמול";
  return formatShortDay(day).replace(/\.\d{2}$/, "");
}

export function greeting(now: Date = new Date()): string {
  const hour = Number(localTime(now).slice(0, 2));
  if (hour >= 5 && hour < 12) return "בוקר טוב";
  if (hour >= 12 && hour < 17) return "צהריים טובים";
  if (hour >= 17 && hour < 22) return "ערב טוב";
  return "לילה טוב";
}
