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
  recordLoginFailure(clientKey: string): Promise<void>;
  /** Failed sign-ins in the last `minutes`: from one client, or from everyone when `clientKey` is null. */
  recentLoginFailures(clientKey: string | null, minutes: number): Promise<number>;
}
