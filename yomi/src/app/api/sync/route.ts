import { revalidatePath } from "next/cache";
import { validSyncToken } from "@/lib/auth";
import { probeImap } from "@/lib/mail/imap";
import { syncMail } from "@/lib/mail/sync";

export const maxDuration = 60;

function authorized(request: Request): boolean {
  const header = request.headers.get("authorization");
  return validSyncToken(header?.toLowerCase().startsWith("bearer ") ? header.slice(7).trim() : null);
}

/** Called on a schedule (every few minutes) to pull new mail. */
export async function POST(request: Request) {
  if (!process.env.SYNC_TOKEN) return Response.json({ error: "SYNC_TOKEN is not configured" }, { status: 503 });
  if (!authorized(request)) return Response.json({ error: "invalid token" }, { status: 401 });

  const outcome = await syncMail();
  if (outcome.stored > 0) revalidatePath("/", "layout");
  return Response.json(outcome);
}

/** Checks that this server can reach the mail server at all. Does not sign in. */
export async function GET(request: Request) {
  if (!authorized(request)) return Response.json({ error: "invalid token" }, { status: 401 });
  return Response.json(await probeImap());
}
