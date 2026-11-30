import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getStore, isDemo, type Store } from "./store";

const COOKIE = "yomi_session";
const SESSION_DAYS = 30;
const MAX_FAILURES = 5;
/** A cap across all clients, for an attacker who rotates addresses. */
const MAX_FAILURES_OVERALL = 30;
const LOCK_MINUTES = 15;

/**
 * - "open": no database and no password, so only sample data is on show.
 * - "password": the normal case.
 * - "locked": real data is connected but no password was set. Nothing is served.
 */
export type AuthMode = "open" | "password" | "locked";

export function authMode(): AuthMode {
  if (process.env.APP_PASSWORD) return "password";
  return isDemo() ? "open" : "locked";
}

function secret(): string {
  return (
    process.env.SESSION_SECRET ||
    createHash("sha256").update(`yomi-session:${process.env.APP_PASSWORD ?? ""}`).digest("hex")
  );
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

function validToken(token: string | undefined): boolean {
  if (!token) return false;
  const [version, expires, signature] = token.split(".");
  if (version !== "v1" || !expires || !signature) return false;
  if (!safeEqual(signature, sign(`v1.${expires}`))) return false;
  return Number(expires) > Date.now();
}

export async function isSignedIn(): Promise<boolean> {
  // Personal data is rendered per request, never prerendered at build time.
  await connection();
  const mode = authMode();
  if (mode === "open") return true;
  if (mode === "locked") return false;
  return validToken((await cookies()).get(COOKIE)?.value);
}

/** Every page and action that touches data goes through this. */
export async function authedStore(): Promise<Store> {
  if (!(await isSignedIn())) redirect("/login");
  return getStore();
}

async function clientKey(): Promise<string> {
  const h = await headers();
  const address = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  return createHash("sha256").update(address).digest("hex").slice(0, 32);
}

export type SignInResult = "ok" | "wrong" | "throttled" | "unavailable";

export async function signIn(password: string): Promise<SignInResult> {
  if (authMode() !== "password") return "unavailable";
  const store = getStore();
  const key = await clientKey();
  const [mine, everyone] = await Promise.all([
    store.recentLoginFailures(key, LOCK_MINUTES),
    store.recentLoginFailures(null, LOCK_MINUTES),
  ]);
  if (mine >= MAX_FAILURES || everyone >= MAX_FAILURES_OVERALL) return "throttled";

  if (!safeEqual(password, process.env.APP_PASSWORD!)) {
    await store.recordLoginFailure(key);
    await new Promise((resolve) => setTimeout(resolve, 600));
    return "wrong";
  }

  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  (await cookies()).set(COOKIE, `v1.${expires}.${sign(`v1.${expires}`)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86_400,
  });
  return "ok";
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** The ingest endpoint is called by automations, which carry a token instead of a session. */
export function validIngestToken(token: string | null): boolean {
  const expected = process.env.INGEST_TOKEN;
  if (!expected || !token) return false;
  return safeEqual(token, expected);
}

/** The scheduled mail sync is called by the database's scheduler, with its own token. */
export function validSyncToken(token: string | null): boolean {
  const expected = process.env.SYNC_TOKEN;
  if (!expected || !token) return false;
  return safeEqual(token, expected);
}
