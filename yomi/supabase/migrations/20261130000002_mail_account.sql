-- The mailbox the app reads over IMAP, and how far it has read. One row at
-- most. `secret` holds the mail app password encrypted by the app with a key
-- that exists only in the server's environment, never in the database.

create table if not exists mail_accounts (
  id int primary key default 1 check (id = 1),
  email text not null,
  secret text not null,
  uid_validity text,
  last_uid bigint not null default 0,
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);

alter table mail_accounts enable row level security;

grant select, insert, update, delete on mail_accounts to yomi_app;

drop policy if exists "yomi app has full access" on mail_accounts;
create policy "yomi app has full access" on mail_accounts
  for all to yomi_app using (true) with check (true);
