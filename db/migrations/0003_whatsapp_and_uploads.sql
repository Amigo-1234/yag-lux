-- Orders paid by arrangement over WhatsApp and confirmed by staff.
alter table payments drop constraint payments_provider_check;
alter table payments add constraint payments_provider_check check (provider in ('sandbox','paystack','whatsapp'));

-- Photos and short clips added in the admin, for hosts without a disk or a separate file store.
create table uploads (
  name text primary key,
  content_type text not null check (content_type in ('image/webp','video/mp4')),
  body bytea not null,
  created_at timestamptz not null default now()
);
alter table uploads enable row level security;
