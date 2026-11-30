import { memoryStore } from "./memory";
import { postgresStore } from "./postgres";
import type { Store } from "./types";

export type { MailAccount, MessageFilter, NewMessage, SourceStat, Store } from "./types";

/** With no database configured the app runs on sample data, for a look around. */
export function isDemo(): boolean {
  return !process.env.DATABASE_URL;
}

export function getStore(): Store {
  return isDemo() ? memoryStore() : postgresStore();
}
