import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Encryption for the few secrets the app must store, such as a mail password.
 * The key lives only in the server's environment (ENCRYPTION_KEY, 64 hex
 * characters), so a copy of the database alone does not reveal them.
 */
function key(): Buffer | null {
  const hex = process.env.ENCRYPTION_KEY?.trim();
  return hex && /^[0-9a-f]{64}$/i.test(hex) ? Buffer.from(hex, "hex") : null;
}

export function canEncrypt(): boolean {
  return key() !== null;
}

export function encrypt(plain: string): string {
  const secret = key();
  if (!secret) throw new Error("ENCRYPTION_KEY is not configured");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", secret, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

/** Returns null when the value was not written with the current key, or was altered. */
export function decrypt(token: string): string | null {
  const secret = key();
  const [version, iv, tag, body] = token.split(".");
  if (!secret || version !== "v1" || !iv || !tag || !body) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", secret, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
