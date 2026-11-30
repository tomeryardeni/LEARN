import { revalidatePath } from "next/cache";
import { validIngestToken } from "@/lib/auth";
import { ingest, parsePayload } from "@/lib/ingest";

export const maxDuration = 60;

const MAX_BYTES = 1_000_000;

function bearer(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (header?.toLowerCase().startsWith("bearer ")) return header.slice(7).trim();
  return request.headers.get("x-yomi-token");
}

/**
 * Receives messages from the automations: the iPhone Shortcut (SMS) and the
 * Gmail script. Body: one message, an array, or `{ "messages": [...] }`, each
 * with `sender`, `body` and optionally `source`, `subject`, `received_at`,
 * `external_id`.
 */
export async function POST(request: Request) {
  if (!process.env.INGEST_TOKEN) {
    return Response.json({ error: "INGEST_TOKEN is not configured" }, { status: 503 });
  }

  // A token in the header is checked before the body is even read.
  const headerToken = bearer(request);
  if (headerToken !== null && !validIngestToken(headerToken)) {
    return Response.json({ error: "invalid token" }, { status: 401 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BYTES) return Response.json({ error: "payload too large" }, { status: 413 });

  let payload: unknown = null;
  try {
    payload = JSON.parse(raw);
  } catch {
    if (headerToken !== null) return Response.json({ error: "body must be JSON" }, { status: 400 });
  }

  // Shortcuts that cannot set a header may send the token inside the JSON instead.
  if (headerToken === null) {
    const inBody =
      typeof payload === "object" && payload !== null && "token" in payload
        ? String((payload as { token: unknown }).token)
        : null;
    if (!validIngestToken(inBody)) return Response.json({ error: "invalid token" }, { status: 401 });
  }

  const { messages, invalid } = parsePayload(payload);
  if (messages.length === 0) {
    return Response.json({ error: "no message with a body was found", invalid }, { status: 400 });
  }

  const result = await ingest(messages);
  if (result.stored > 0) revalidatePath("/", "layout");
  return Response.json({ ...result, invalid });
}
