import { createHash } from "node:crypto";
import { classify } from "./classify";
import { getStore } from "./store";
import { localDate } from "./time";
import { SOURCES, type RawMessage, type Source } from "./types";

const MAX_BODY = 20_000;
const MAX_BATCH = 50;

export interface Incoming extends RawMessage {
  externalId: string;
}

export interface IngestResult {
  received: number;
  stored: number;
  duplicates: number;
  /** One-time codes are recognised and deliberately not kept. */
  skipped: number;
  invalid: number;
}

function text(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;
  if (typeof value === "number") return String(value);
  return null;
}

function pick(record: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = text(record[key]);
    if (value) return value;
  }
  return null;
}

function parseDate(value: string | null): string {
  if (value) {
    const date = new Date(value);
    const now = Date.now();
    // Accept real timestamps only; a clock that is far in the future is a mistake.
    if (!Number.isNaN(date.getTime()) && date.getTime() < now + 86_400_000 && date.getFullYear() > 2000) {
      return date.toISOString();
    }
  }
  return new Date().toISOString();
}

/** Turn one loosely shaped JSON object into a message, or null when it has no text. */
export function parseIncoming(input: unknown, defaultSource: Source = "sms"): Incoming | null {
  if (typeof input !== "object" || input === null) return null;
  const record = input as Record<string, unknown>;

  const body = pick(record, "body", "text", "message", "content");
  if (!body) return null;
  const sourceText = pick(record, "source", "channel")?.toLowerCase();
  const source = SOURCES.find((s) => s === sourceText) ?? (sourceText === "email" ? "gmail" : defaultSource);
  const sender = pick(record, "sender", "from", "name") ?? "לא ידוע";
  const subject = pick(record, "subject", "title");
  const receivedAt = parseDate(pick(record, "received_at", "receivedAt", "date", "time"));

  const clipped = body.slice(0, MAX_BODY);
  const externalId =
    pick(record, "external_id", "externalId", "id") ??
    createHash("sha256")
      .update([sender, subject ?? "", clipped, localDate(receivedAt)].join("\n"))
      .digest("hex")
      .slice(0, 40);

  return {
    source,
    sender: sender.slice(0, 200),
    subject: subject?.slice(0, 500) ?? null,
    body: clipped,
    receivedAt,
    externalId: externalId.slice(0, 200),
  };
}

/** Accepts one message, an array of messages, or `{ messages: [...] }`. */
export function parsePayload(payload: unknown): { messages: Incoming[]; invalid: number } {
  const wrapper = payload as { messages?: unknown; source?: unknown } | null;
  const list = Array.isArray(payload)
    ? payload
    : Array.isArray(wrapper?.messages)
      ? wrapper.messages
      : [payload];
  const messages: Incoming[] = [];
  let invalid = 0;
  for (const entry of list.slice(0, MAX_BATCH)) {
    const message = parseIncoming(entry);
    if (message) messages.push(message);
    else invalid += 1;
  }
  return { messages, invalid: invalid + Math.max(0, list.length - MAX_BATCH) };
}

export async function ingest(messages: Incoming[]): Promise<IngestResult> {
  const store = getStore();
  const result: IngestResult = { received: messages.length, stored: 0, duplicates: 0, skipped: 0, invalid: 0 };

  for (const message of messages) {
    const { externalId, ...raw } = message;
    const c = await classify(raw);
    if (c.category === "otp") {
      result.skipped += 1;
      continue;
    }
    const inserted = await store.insertMessage(
      { ...raw, externalId, category: c.category, confidence: c.confidence, classifiedBy: c.classifiedBy },
      c.item,
    );
    if (inserted) result.stored += 1;
    else result.duplicates += 1;
  }
  return result;
}
