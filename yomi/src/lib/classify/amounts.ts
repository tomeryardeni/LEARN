export interface FoundAmount {
  value: number;
  index: number;
  length: number;
}

const NUMBER = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?`;
const SHEKEL_AFTER = String.raw`(?:₪|ש["']?ח(?![א-ת])|שקלים|שקל(?![א-ת])|nis\b|ils\b)`;
const SHEKEL_BEFORE = String.raw`(?:₪|nis|ils)`;

function parseNumber(text: string): number {
  return Number(text.replace(/,/g, ""));
}

/** Every shekel amount in `text`, in order of appearance. */
export function findAmounts(text: string): FoundAmount[] {
  const found: FoundAmount[] = [];
  const add = (index: number, length: number, value: number) => {
    if (!Number.isFinite(value) || value <= 0 || value > 10_000_000) return;
    if (found.some((f) => index < f.index + f.length && f.index < index + length)) return;
    found.push({ value, index, length });
  };

  const before = new RegExp(`${SHEKEL_BEFORE}\\s?(${NUMBER})(?!\\d)`, "gi");
  for (const m of text.matchAll(before)) add(m.index, m[0].length, parseNumber(m[1]));

  const after = new RegExp(`(?<![\\d.,])(${NUMBER})\\s?${SHEKEL_AFTER}`, "gi");
  for (const m of text.matchAll(after)) add(m.index, m[0].length, parseNumber(m[1]));

  return found.sort((a, b) => a.index - b.index);
}

/** The first amount that follows one of the cue phrases closely. */
export function amountAfterCue(text: string, amounts: FoundAmount[], cue: RegExp, reach = 24): FoundAmount | null {
  const flags = cue.flags.includes("g") ? cue.flags : cue.flags + "g";
  for (const m of text.matchAll(new RegExp(cue.source, flags))) {
    const end = m.index + m[0].length;
    const hit = amounts.find((a) => a.index >= end - 1 && a.index - end <= reach);
    if (hit) return hit;
  }
  return null;
}

/** "30%", "1+1", "משלוח חינם" - the headline of a promotion, when there is one. */
export function findDiscount(text: string): string | null {
  const percent = [...text.matchAll(/(?<![\d.])(\d{1,2})\s?%/g)].map((m) => Number(m[1])).filter((n) => n > 0);
  if (percent.length > 0) {
    const best = Math.max(...percent);
    const upTo = /עד\s*-?\s*\d{1,2}\s?%|up to \d{1,2}\s?%/i.test(text);
    return upTo ? `עד ${best}%` : `${best}%`;
  }
  const bundle = text.match(/(?<!\d)([1-4])\s?\+\s?([1-3])(?!\d)/);
  if (bundle) return `${bundle[1]}+${bundle[2]}`;
  if (/משלוח חינם|free shipping/i.test(text)) return "משלוח חינם";
  const off = text.match(/(\d{2,4})\s?(?:₪|ש["']?ח)\s?(?:הנחה|מתנה)/);
  if (off) return `₪${off[1]} הנחה`;
  return null;
}
