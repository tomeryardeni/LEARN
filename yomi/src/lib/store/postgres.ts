import postgres, { type Sql, type TransactionSql } from "postgres";
import type { Category, Classification, Item, ItemDraft, ItemStatus, Message, Source } from "../types";
import type { MailAccount, MessageFilter, NewMessage, SourceStat, Store } from "./types";

const globalForSql = globalThis as unknown as { yomiSql?: Sql };

/**
 * A database on another machine is always reached over TLS, even when the
 * connection string does not ask for it. A string that sets `sslmode` itself
 * (for example `verify-full`) keeps its own choice.
 */
function tlsFor(connection: string): { ssl?: "require" } {
  try {
    const url = new URL(connection);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return local || url.searchParams.has("sslmode") ? {} : { ssl: "require" };
  } catch {
    return { ssl: "require" };
  }
}

function connect(): Sql {
  const connection = process.env.DATABASE_URL!;
  // `prepare: false` is what Supabase's transaction pooler (port 6543) needs.
  globalForSql.yomiSql ??= postgres(connection, {
    prepare: false,
    max: 3,
    idle_timeout: 20,
    connect_timeout: 15,
    ...tlsFor(connection),
  });
  return globalForSql.yomiSql;
}

interface MessageRow {
  id: string;
  source: Source;
  external_id: string;
  sender: string;
  subject: string | null;
  body: string;
  received_at: Date;
  category: Category;
  confidence: number;
  classified_by: Message["classifiedBy"];
  is_archived: boolean;
}

function toMessage(row: MessageRow): Message {
  return {
    id: row.id,
    source: row.source,
    externalId: row.external_id,
    sender: row.sender,
    subject: row.subject,
    body: row.body,
    receivedAt: new Date(row.received_at).toISOString(),
    category: row.category,
    confidence: Number(row.confidence),
    classifiedBy: row.classified_by,
    isArchived: row.is_archived,
  };
}

interface ItemRow {
  id: string;
  message_id: string;
  kind: Item["kind"];
  title: string;
  merchant: string | null;
  amount: string | null;
  code: string | null;
  day: string | null;
  time: string | null;
  topic: Item["topic"];
  discount: string | null;
  url: string | null;
  status: ItemStatus;
  created_at: Date;
  sender: string;
  source: Source;
  received_at: Date;
}

function toItem(row: ItemRow): Item {
  return {
    id: row.id,
    messageId: row.message_id,
    kind: row.kind,
    title: row.title,
    merchant: row.merchant,
    amount: row.amount === null ? null : Number(row.amount),
    code: row.code,
    date: row.day,
    time: row.time,
    topic: row.topic,
    discount: row.discount,
    url: row.url,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    sender: row.sender,
    source: row.source,
    receivedAt: new Date(row.received_at).toISOString(),
  };
}

async function insertItem(tx: Sql | TransactionSql, messageId: string, item: ItemDraft): Promise<void> {
  await tx`
    insert into items (message_id, kind, title, merchant, amount, code, date, time, topic, discount, url, status)
    values (
      ${messageId}, ${item.kind}, ${item.title}, ${item.merchant}, ${item.amount}, ${item.code},
      ${item.date}, ${item.time}, ${item.topic}, ${item.discount}, ${item.url}, ${item.status}
    )
  `;
}

export function postgresStore(): Store {
  const sql = connect();

  return {
    async insertMessage(message: NewMessage, item: ItemDraft | null) {
      return sql.begin(async (tx) => {
        const rows = await tx<{ id: string }[]>`
          insert into messages
            (source, external_id, sender, subject, body, received_at, category, confidence, classified_by)
          values (
            ${message.source}, ${message.externalId}, ${message.sender}, ${message.subject}, ${message.body},
            ${message.receivedAt}, ${message.category}, ${message.confidence}, ${message.classifiedBy}
          )
          on conflict (source, external_id) do nothing
          returning id
        `;
        if (rows.length === 0) return false;
        if (item) await insertItem(tx, rows[0].id, item);
        return true;
      });
    },

    async listMessages(filter: MessageFilter = {}) {
      const like = filter.query ? `%${filter.query.replace(/[\\%_]/g, "\\$&")}%` : null;
      const rows = await sql<MessageRow[]>`
        select id, source, external_id, sender, subject, body, received_at, category, confidence,
               classified_by, is_archived
        from messages
        where is_archived = ${filter.archived ?? false}
          ${filter.category ? sql`and category = ${filter.category}` : sql``}
          ${like ? sql`and (sender ilike ${like} or subject ilike ${like} or body ilike ${like})` : sql``}
        order by received_at desc
        limit ${filter.limit ?? 150}
      `;
      return rows.map(toMessage);
    },

    async countByCategory() {
      const rows = await sql<{ category: Category; count: number }[]>`
        select category, count(*)::int as count from messages where not is_archived group by category
      `;
      return Object.fromEntries(rows.map((r) => [r.category, r.count]));
    },

    async getMessage(id: string) {
      const rows = await sql<MessageRow[]>`
        select id, source, external_id, sender, subject, body, received_at, category, confidence,
               classified_by, is_archived
        from messages where id = ${id}
      `;
      return rows[0] ? toMessage(rows[0]) : null;
    },

    async reclassify(id: string, c: Classification) {
      await sql.begin(async (tx) => {
        await tx`
          update messages
          set category = ${c.category}, confidence = ${c.confidence}, classified_by = ${c.classifiedBy}
          where id = ${id}
        `;
        await tx`delete from items where message_id = ${id}`;
        if (c.item) await insertItem(tx, id, c.item);
      });
    },

    async setArchived(id: string, archived: boolean) {
      await sql`update messages set is_archived = ${archived} where id = ${id}`;
    },

    async deleteMessage(id: string) {
      await sql`delete from messages where id = ${id}`;
    },

    async listItems() {
      const rows = await sql<ItemRow[]>`
        select i.id, i.message_id, i.kind, i.title, i.merchant, i.amount, i.code,
               to_char(i.date, 'YYYY-MM-DD') as day, i.time, i.topic, i.discount, i.url, i.status,
               i.created_at, m.sender, m.source, m.received_at
        from items i
        join messages m on m.id = i.message_id
        order by m.received_at desc
        limit 3000
      `;
      return rows.map(toItem);
    },

    async setItemStatus(id: string, status: ItemStatus) {
      await sql`update items set status = ${status} where id = ${id}`;
    },

    async sourceStats() {
      const rows = await sql<{ source: Source; count: number; last: Date | null }[]>`
        select source, count(*)::int as count, max(received_at) as last from messages group by source
      `;
      return rows.map(
        (r): SourceStat => ({
          source: r.source,
          count: r.count,
          lastReceivedAt: r.last ? new Date(r.last).toISOString() : null,
        }),
      );
    },

    async getMailAccount() {
      const rows = await sql<
        {
          email: string;
          secret: string;
          uid_validity: string | null;
          last_uid: string;
          last_synced_at: Date | null;
          last_error: string | null;
        }[]
      >`select email, secret, uid_validity, last_uid, last_synced_at, last_error from mail_accounts where id = 1`;
      const row = rows[0];
      if (!row) return null;
      return {
        email: row.email,
        secret: row.secret,
        uidValidity: row.uid_validity,
        lastUid: Number(row.last_uid),
        lastSyncedAt: row.last_synced_at ? new Date(row.last_synced_at).toISOString() : null,
        lastError: row.last_error,
      } satisfies MailAccount;
    },

    async saveMailAccount(account) {
      await sql`
        insert into mail_accounts (id, email, secret, uid_validity, last_uid, last_synced_at, last_error)
        values (1, ${account.email}, ${account.secret}, ${account.uidValidity}, ${account.lastUid}, now(), null)
        on conflict (id) do update set
          email = excluded.email, secret = excluded.secret, uid_validity = excluded.uid_validity,
          last_uid = excluded.last_uid, last_synced_at = now(), last_error = null
      `;
    },

    async recordMailSync(result) {
      if (result.cursor) {
        await sql`
          update mail_accounts
          set uid_validity = ${result.cursor.uidValidity}, last_uid = ${result.cursor.lastUid},
              last_synced_at = now(), last_error = ${result.error}
          where id = 1
        `;
      } else {
        await sql`update mail_accounts set last_error = ${result.error} where id = 1`;
      }
    },

    async deleteMailAccount() {
      await sql`delete from mail_accounts where id = 1`;
    },

    async recordLoginFailure(clientKey: string) {
      await sql`insert into login_attempts (client_key) values (${clientKey})`;
      await sql`delete from login_attempts where created_at < now() - interval '1 day'`;
    },

    async recentLoginFailures(clientKey: string | null, minutes: number) {
      const rows = await sql<{ count: number }[]>`
        select count(*)::int as count from login_attempts
        where created_at > now() - make_interval(mins => ${minutes}::int)
          ${clientKey === null ? sql`` : sql`and client_key = ${clientKey}`}
      `;
      return rows[0]?.count ?? 0;
    },
  };
}
