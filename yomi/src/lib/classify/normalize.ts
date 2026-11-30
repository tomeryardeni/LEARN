/**
 * Bring a message into one predictable shape before matching: no vowel points,
 * no invisible direction marks, one kind of quote and dash.
 */
export function normalizeText(input: string): string {
  return input
    .replace(/־/g, "-") // Hebrew maqaf, before the vowel-point range below
    .replace(/[֑-ׇ]/g, "")
    .replace(/[​-‏‪-‮⁦-⁩﻿]/g, "")
    .replace(/[״“”„]/g, '"')
    .replace(/[׳‘’`´]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/ /g, " ")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** `"FOX Home" <news@fox.co.il>` → name "FOX Home", address "news@fox.co.il". */
export function parseSender(raw: string): { name: string; address: string | null } {
  const text = raw.trim();
  const angled = text.match(/^(.*?)<([^<>\s]+@[^<>\s]+)>\s*$/);
  if (angled) {
    const name = angled[1].trim().replace(/^["']|["']$/g, "").trim();
    return { name: name || domainLabel(angled[2]), address: angled[2].toLowerCase() };
  }
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
    return { name: domainLabel(text), address: text.toLowerCase() };
  }
  return { name: text, address: null };
}

function domainLabel(address: string): string {
  const domain = address.split("@")[1] ?? address;
  const parts = domain.toLowerCase().split(".");
  const generic = new Set(["co", "com", "org", "net", "gov", "ac", "il", "io", "mail", "email", "info"]);
  const label = [...parts].reverse().find((p) => !generic.has(p)) ?? parts[0];
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** True for a plain mobile/landline number rather than a business sender name. */
export function isPhoneNumber(sender: string): boolean {
  const digits = sender.replace(/[\s\-()]/g, "");
  return /^\+?\d{7,15}$/.test(digits);
}

export function firstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"')\]]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;:!?]+$/, "");
}
