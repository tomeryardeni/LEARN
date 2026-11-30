-- Yomi: one person's messages and the things extracted from them.
-- The app reaches these tables only from its server, over a direct database
-- connection. Row level security is on, and the only policies (next migration)
-- are for the app's own role, so the public Supabase Data API (publishable
-- key) can read and write nothing.

create table if not exists messages (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('gmail', 'sms', 'manual')),
  external_id text not null,
  sender text not null,
  subject text,
  body text not null,
  received_at timestamptz not null,
  category text not null check (category in (
    'coupon', 'deal', 'bill', 'money', 'delivery', 'appointment',
    'event', 'travel', 'otp', 'personal', 'other'
  )),
  confidence real not null default 0,
  classified_by text not null default 'rules' check (classified_by in ('rules', 'ai', 'manual')),
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  unique (source, external_id)
);

create index if not exists messages_received_at_idx on messages (received_at desc);
create index if not exists messages_category_idx on messages (category, received_at desc);

create table if not exists items (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null unique references messages (id) on delete cascade,
  kind text not null check (kind in (
    'coupon', 'deal', 'bill', 'charge', 'delivery', 'appointment', 'event', 'travel'
  )),
  title text not null,
  merchant text,
  amount numeric(12, 2),
  code text,
  -- Local (Israel) calendar date: expiry, due date or the day it happens.
  date date,
  -- Local clock time, HH:MM.
  time text,
  topic text,
  discount text,
  url text,
  status text not null default 'active' check (status in ('active', 'used', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists items_kind_idx on items (kind, status);

create table if not exists login_attempts (
  id bigint generated always as identity primary key,
  client_key text not null,
  created_at timestamptz not null default now()
);

create index if not exists login_attempts_key_idx on login_attempts (client_key, created_at desc);

alter table messages enable row level security;
alter table items enable row level security;
alter table login_attempts enable row level security;
