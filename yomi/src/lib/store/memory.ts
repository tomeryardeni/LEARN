import { randomUUID } from "node:crypto";
import { classifyByRules } from "../classify/rules";
import { demoMessages } from "../demo";
import type { Category, Classification, Item, ItemDraft, ItemStatus, Message, Source } from "../types";
import type { MailAccount, MessageFilter, NewMessage, SourceStat, Store } from "./types";

interface StoredItem extends ItemDraft {
  id: string;
  messageId: string;
  createdAt: string;
}

interface Memory {
  messages: Message[];
  items: StoredItem[];
  failures: { clientKey: string; at: number }[];
  mail: MailAccount | null;
}

const globalForMemory = globalThis as unknown as { yomiMemory?: Memory };

function seed(): Memory {
  const memory: Memory = { messages: [], items: [], failures: [], mail: null };
  demoMessages().forEach((raw, index) => {
    const c = classifyByRules(raw);
    if (c.category === "otp") return;
    const id = randomUUID();
    memory.messages.push({
      ...raw,
      id,
      externalId: `demo-${index}`,
      category: c.category,
      confidence: c.confidence,
      classifiedBy: c.classifiedBy,
      isArchived: false,
    });
    if (c.item) memory.items.push({ ...c.item, id: randomUUID(), messageId: id, createdAt: raw.receivedAt });
  });
  return memory;
}

/** Storage for demo mode: lives in the server process and resets when it restarts. */
export function memoryStore(): Store {
  const memory = (globalForMemory.yomiMemory ??= seed());

  return {
    async insertMessage(message: NewMessage, item: ItemDraft | null) {
      const exists = memory.messages.some(
        (m) => m.source === message.source && m.externalId === message.externalId,
      );
      if (exists) return false;
      const id = randomUUID();
      memory.messages.push({ ...message, id, isArchived: false });
      if (item) {
        memory.items.push({ ...item, id: randomUUID(), messageId: id, createdAt: new Date().toISOString() });
      }
      return true;
    },

    async listMessages(filter: MessageFilter = {}) {
      const query = filter.query?.toLowerCase();
      return memory.messages
        .filter((m) => m.isArchived === (filter.archived ?? false))
        .filter((m) => !filter.category || m.category === filter.category)
        .filter(
          (m) =>
            !query || [m.sender, m.subject ?? "", m.body].some((field) => field.toLowerCase().includes(query)),
        )
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
        .slice(0, filter.limit ?? 150);
    },

    async countByCategory() {
      const counts: Partial<Record<Category, number>> = {};
      for (const m of memory.messages) {
        if (!m.isArchived) counts[m.category] = (counts[m.category] ?? 0) + 1;
      }
      return counts;
    },

    async getMessage(id: string) {
      return memory.messages.find((m) => m.id === id) ?? null;
    },

    async reclassify(id: string, c: Classification) {
      const message = memory.messages.find((m) => m.id === id);
      if (!message) return;
      message.category = c.category;
      message.confidence = c.confidence;
      message.classifiedBy = c.classifiedBy;
      memory.items = memory.items.filter((i) => i.messageId !== id);
      if (c.item) {
        memory.items.push({ ...c.item, id: randomUUID(), messageId: id, createdAt: new Date().toISOString() });
      }
    },

    async setArchived(id: string, archived: boolean) {
      const message = memory.messages.find((m) => m.id === id);
      if (message) message.isArchived = archived;
    },

    async deleteMessage(id: string) {
      memory.messages = memory.messages.filter((m) => m.id !== id);
      memory.items = memory.items.filter((i) => i.messageId !== id);
    },

    async listItems() {
      const byId = new Map(memory.messages.map((m) => [m.id, m]));
      return memory.items
        .flatMap((item): Item[] => {
          const message = byId.get(item.messageId);
          if (!message) return [];
          return [{ ...item, sender: message.sender, source: message.source, receivedAt: message.receivedAt }];
        })
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    },

    async setItemStatus(id: string, status: ItemStatus) {
      const item = memory.items.find((i) => i.id === id);
      if (item) item.status = status;
    },

    async sourceStats() {
      const stats = new Map<Source, SourceStat>();
      for (const m of memory.messages) {
        const stat = stats.get(m.source) ?? { source: m.source, count: 0, lastReceivedAt: null };
        stat.count += 1;
        if (!stat.lastReceivedAt || m.receivedAt > stat.lastReceivedAt) stat.lastReceivedAt = m.receivedAt;
        stats.set(m.source, stat);
      }
      return [...stats.values()];
    },

    async getMailAccount() {
      return memory.mail ? { ...memory.mail } : null;
    },

    async saveMailAccount(account) {
      memory.mail = { ...account, lastSyncedAt: new Date().toISOString(), lastError: null };
    },

    async recordMailSync(result) {
      if (!memory.mail) return;
      if (result.cursor) {
        memory.mail = { ...memory.mail, ...result.cursor, lastSyncedAt: new Date().toISOString(), lastError: result.error };
      } else {
        memory.mail = { ...memory.mail, lastError: result.error };
      }
    },

    async deleteMailAccount() {
      memory.mail = null;
    },

    async recordLoginFailure(clientKey: string) {
      memory.failures.push({ clientKey, at: Date.now() });
    },

    async recentLoginFailures(clientKey: string | null, minutes: number) {
      const since = Date.now() - minutes * 60_000;
      return memory.failures.filter((f) => (clientKey === null || f.clientKey === clientKey) && f.at > since).length;
    },
  };
}
