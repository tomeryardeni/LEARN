import type {
  Category,
  Classification,
  ClassifiedBy,
  Item,
  ItemDraft,
  ItemStatus,
  Message,
  RawMessage,
  Source,
} from "../types";

export interface NewMessage extends RawMessage {
  externalId: string;
  category: Category;
  confidence: number;
  classifiedBy: ClassifiedBy;
}

export interface MessageFilter {
  category?: Category;
  query?: string;
  archived?: boolean;
  limit?: number;
}

export interface SourceStat {
  source: Source;
  count: number;
  lastReceivedAt: string | null;
}

/** The mailbox the app reads, and how far it has read. The password is stored encrypted. */
export interface MailAccount {
  email: string;
  /** Encrypted app password (see lib/crypto). */
  secret: string;
  uidValidity: string | null;
  lastUid: number;
  /** ISO timestamp */
  lastSyncedAt: string | null;
  lastError: string | null;
}

export interface Store {
  /** Returns false when this message was already stored. */
  insertMessage(message: NewMessage, item: ItemDraft | null): Promise<boolean>;
  listMessages(filter?: MessageFilter): Promise<Message[]>;
  /** Counts of messages that are not archived. */
  countByCategory(): Promise<Partial<Record<Category, number>>>;
  getMessage(id: string): Promise<Message | null>;
  /** Replace a message's category and its extracted item. */
  reclassify(id: string, classification: Classification): Promise<void>;
  setArchived(id: string, archived: boolean): Promise<void>;
  deleteMessage(id: string): Promise<void>;
  listItems(): Promise<Item[]>;
  setItemStatus(id: string, status: ItemStatus): Promise<void>;
  sourceStats(): Promise<SourceStat[]>;
  getMailAccount(): Promise<MailAccount | null>;
  /** Connect a mailbox, replacing any previous one. */
  saveMailAccount(account: Pick<MailAccount, "email" | "secret" | "uidValidity" | "lastUid">): Promise<void>;
  /** Record the outcome of a sync. A cursor is only passed when the sync got that far. */
  recordMailSync(result: { cursor?: { uidValidity: string | null; lastUid: number }; error: string | null }): Promise<void>;
  deleteMailAccount(): Promise<void>;
  recordLoginFailure(clientKey: string): Promise<void>;
  /** Failed sign-ins in the last `minutes`: from one client, or from everyone when `clientKey` is null. */
  recentLoginFailures(clientKey: string | null, minutes: number): Promise<number>;
}
