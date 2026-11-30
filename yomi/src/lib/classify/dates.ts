import { addDays, diffDays, makeDate, weekday } from "../time";

export interface FoundDate {
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, when a clock time sits next to the date */
  time: string | null;
  index: number;
  length: number;
}

const HEB_MONTHS: Record<string, number> = {
  ינואר: 1,
  פברואר: 2,
  מרץ: 3,
  מרס: 3,
  אפריל: 4,
  מאי: 5,
  יוני: 6,
  יולי: 7,
  אוגוסט: 8,
  ספטמבר: 9,
  אוקטובר: 10,
  נובמבר: 11,
  דצמבר: 12,
};
const ENG_MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const HEB_WEEKDAYS: Record<string, number> = {
  ראשון: 0,
  שני: 1,
  שלישי: 2,
  רביעי: 3,
  חמישי: 4,
  שישי: 5,
  שבת: 6,
};

const hebMonthNames = Object.keys(HEB_MONTHS).join("|");
const engMonthNames = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

/**
 * A date written without a year means the nearest sensible one: normally the
 * next occurrence, but a date that just passed stays in the past.
 */
function withInferredYear(month: number, day: number, ref: string): string | null {
  const refYear = Number(ref.slice(0, 4));
  const candidates = [refYear - 1, refYear, refYear + 1]
    .map((y) => makeDate(y, month, day))
    .filter((d): d is string => d !== null);
  if (candidates.length === 0) return null;
  const future = candidates.find((d) => diffDays(ref, d) >= 0);
  const recentPast = [...candidates].reverse().find((d) => {
    const n = diffDays(ref, d);
    return n < 0 && n >= -45;
  });
  if (future && recentPast && diffDays(ref, future) > 300) return recentPast;
  return future ?? recentPast ?? candidates[candidates.length - 1];
}

function fullYear(text: string): number {
  const n = Number(text);
  return text.length === 2 ? 2000 + n : n;
}

/** A dotted day.month with no year looks exactly like a price, so it needs a date cue. */
const DOT_DATE_CUE = /(?:עד(?: ה| ל)?|תאריך|תוקף|יום [א-ת']+,?|מה|until|by|on)[\s-]*$/i;
const TIME_AHEAD = /^[\s,]*(?:בשעה|ב-?|at)?\s*(?:[01]?\d|2[0-3]):[0-5]\d/;

/** Every calendar date mentioned in `text`, in order of appearance. */
export function findDates(text: string, ref: string): FoundDate[] {
  const found: (FoundDate & { fromWeekday?: boolean })[] = [];
  const overlaps = (index: number, length: number) =>
    found.some((f) => index < f.index + f.length && f.index < index + length);
  const add = (index: number, length: number, date: string | null, fromWeekday = false) => {
    if (date && !overlaps(index, length)) found.push({ date, time: null, index, length, fromWeekday });
  };

  for (const m of text.matchAll(/(?<![\d-])(20\d{2})-(\d{2})-(\d{2})(?![\d-])/g)) {
    add(m.index, m[0].length, makeDate(Number(m[1]), Number(m[2]), Number(m[3])));
  }

  for (const m of text.matchAll(/(?<![\d.\/])(\d{1,2})([.\/-])(\d{1,2})\2(\d{4}|\d{2})(?!\d|\.\d)/g)) {
    if (m[2] === "-" && m[4].length === 2) continue;
    add(m.index, m[0].length, makeDate(fullYear(m[4]), Number(m[3]), Number(m[1])));
  }

  for (const m of text.matchAll(/(?<![\d.\/:])(\d{1,2})\/(\d{1,2})(?![\d\/])/g)) {
    if (m[0] === "24/7") continue;
    add(m.index, m[0].length, withInferredYear(Number(m[2]), Number(m[1]), ref));
  }

  for (const m of text.matchAll(/(?<![\d.\/:,])(\d{1,2})\.(\d{1,2})(?![\d\/%]|\.\d)/g)) {
    const before = text.slice(Math.max(0, m.index - 16), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 24);
    if (/^\s*(?:₪|ש["']?ח|שקל|nis|ils|%)/i.test(after)) continue;
    if (/[₪$€]\s*$/.test(before)) continue;
    if (!DOT_DATE_CUE.test(before) && !TIME_AHEAD.test(after)) continue;
    add(m.index, m[0].length, withInferredYear(Number(m[2]), Number(m[1]), ref));
  }

  const hebrew = new RegExp(
    `(?<!\\d)(\\d{1,2})\\s*(?:ב|ל)?-?\\s*(${hebMonthNames})(?![א-ת])(?:\\s*,?\\s*(20\\d{2}))?`,
    "g",
  );
  for (const m of text.matchAll(hebrew)) {
    const month = HEB_MONTHS[m[2]];
    const day = Number(m[1]);
    add(m.index, m[0].length, m[3] ? makeDate(Number(m[3]), month, day) : withInferredYear(month, day, ref));
  }

  const dayFirst = new RegExp(`(?<![\\d.])(\\d{1,2})(?:st|nd|rd|th)?\\s+(${engMonthNames})\\b\\.?,?(?:\\s+(20\\d{2}))?`, "gi");
  for (const m of text.matchAll(dayFirst)) {
    const month = ENG_MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1;
    const day = Number(m[1]);
    add(m.index, m[0].length, m[3] ? makeDate(Number(m[3]), month, day) : withInferredYear(month, day, ref));
  }
  const monthFirst = new RegExp(`\\b(${engMonthNames})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(20\\d{2}))?`, "gi");
  for (const m of text.matchAll(monthFirst)) {
    const month = ENG_MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1;
    const day = Number(m[2]);
    add(m.index, m[0].length, m[3] ? makeDate(Number(m[3]), month, day) : withInferredYear(month, day, ref));
  }

  for (const m of text.matchAll(/(?<![א-ת])מחרתיים(?![א-ת])/g)) add(m.index, m[0].length, addDays(ref, 2));
  for (const m of text.matchAll(/(?<![א-ת])[לב]?מחר(?![א-ת])/g)) add(m.index, m[0].length, addDays(ref, 1));
  for (const m of text.matchAll(/(?<![א-ת])היום(?![א-ת])/g)) add(m.index, m[0].length, ref);
  for (const m of text.matchAll(/\b(today|tonight)\b/gi)) add(m.index, m[0].length, ref);
  for (const m of text.matchAll(/\btomorrow\b/gi)) add(m.index, m[0].length, addDays(ref, 1));

  const weekdays = new RegExp(`(?<![א-ת])ב?יום (${Object.keys(HEB_WEEKDAYS).join("|")})(?![א-ת])`, "g");
  for (const m of text.matchAll(weekdays)) {
    const target = HEB_WEEKDAYS[m[1]];
    const ahead = (target - weekday(ref) + 7) % 7 || 7;
    add(m.index, m[0].length, addDays(ref, ahead), true);
  }

  found.sort((a, b) => a.index - b.index);
  // "ביום שלישי 08/12/2026": the weekday only decorates the real date next to it.
  const dates = found.filter((f, i) => {
    const next = found[i + 1];
    return !(f.fromWeekday && next && !next.fromWeekday && next.index - (f.index + f.length) <= 4);
  });
  attachTimes(text, dates);
  return dates.map(({ date, time, index, length }) => ({ date, time, index, length }));
}

interface FoundTime {
  time: string;
  index: number;
}

function findTimes(text: string): FoundTime[] {
  const times: FoundTime[] = [];
  for (const m of text.matchAll(/(?<![\d:.])([01]?\d|2[0-3]):([0-5]\d)(?![\d:])/g)) {
    times.push({ time: `${m[1].padStart(2, "0")}:${m[2]}`, index: m.index });
  }
  return times;
}

/** Pair each date with the clock time written right after it (or just before). */
function attachTimes(text: string, dates: FoundDate[]): void {
  const times = findTimes(text);
  if (times.length === 0) return;
  const used = new Set<number>();
  for (const d of dates) {
    const end = d.index + d.length;
    let pick = times.findIndex((t, i) => !used.has(i) && t.index >= end && t.index - end <= 30);
    if (pick === -1) {
      for (let i = times.length - 1; i >= 0; i--) {
        if (!used.has(i) && times[i].index < d.index && d.index - times[i].index <= 30) {
          pick = i;
          break;
        }
      }
    }
    if (pick !== -1) {
      d.time = times[pick].time;
      used.add(pick);
    }
  }
}

/** The first date that follows one of the cue phrases closely. */
export function dateAfterCue(text: string, dates: FoundDate[], cue: RegExp, reach = 30): FoundDate | null {
  const flags = cue.flags.includes("g") ? cue.flags : cue.flags + "g";
  for (const m of text.matchAll(new RegExp(cue.source, flags))) {
    const end = m.index + m[0].length;
    const hit = dates.find((d) => d.index >= end - 1 && d.index - end <= reach);
    if (hit) return hit;
  }
  return null;
}

export function firstOnOrAfter(dates: FoundDate[], ref: string): FoundDate | null {
  return dates.find((d) => d.date >= ref) ?? null;
}

export function lastOnOrAfter(dates: FoundDate[], ref: string): FoundDate | null {
  return [...dates].reverse().find((d) => d.date >= ref) ?? null;
}
