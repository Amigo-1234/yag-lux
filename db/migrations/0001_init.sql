-- YAG LUX core schema. All money is stored as integer minor units (kobo for NGN).
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

create function touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ───────────── people ─────────────
create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email)),
  password_hash text,
  google_sub text unique,
  full_name text not null default '',
  phone text,
  role text not null default 'customer' check (role in ('customer','owner','administrator','order_manager','inventory_manager')),
  email_verified_at timestamptz,
  notify_orders boolean not null default true,
  notify_marketing boolean not null default false,
  deletion_requested_at timestamptz,
  disabled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index users_email_key on users (email);
create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index sessions_user_idx on sessions (user_id);
create table auth_tokens (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  purpose text not null check (purpose in ('verify_email','reset_password')),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create table rate_limits (
  key text primary key,
  count int not null default 0,
  resets_at timestamptz not null
);
create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  label text not null default 'Home',
  full_name text not null, phone text not null,
  country text not null, state text not null default '', city text not null,
  line1 text not null, postal_code text not null default '',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on addresses (user_id);

-- ───────────── catalogue ─────────────
create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null, description text not null default '',
  image_url text, stage_hex text not null default '#D9DAD6',
  sort int not null default 0, active boolean not null default true,
  created_at timestamptz not null default now()
);
create table collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null, tagline text not null default '', description text not null default '',
  image_url text, stage_hex text not null default '#D9DAD6',
  featured boolean not null default false, published boolean not null default true,
  release_at timestamptz,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create table size_charts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_id uuid references categories on delete set null,
  columns text[] not null default '{}',          -- e.g. {Chest,Length}
  rows jsonb not null default '[]',              -- [{"size":"M","values":[112,70]}] in centimetres
  how_to_measure text not null default '', fit_notes text not null default '',
  confirmed boolean not null default false,       -- only confirmed charts are shown to customers
  created_at timestamptz not null default now()
);
create table products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null, description text not null default '',
  category_id uuid references categories on delete set null,
  size_chart_id uuid references size_charts on delete set null,
  status text not null default 'draft' check (status in ('draft','active','archived')),
  price_minor bigint check (price_minor >= 0),
  compare_at_minor bigint check (compare_at_minor >= 0),
  price_status text not null default 'unconfirmed' check (price_status in ('unconfirmed','demo','confirmed')),
  set_mode text not null default 'single' check (set_mode in ('single','together','split_sizes')),
  featured boolean not null default false,
  materials text not null default '', fit text not null default '', care text not null default '',
  tags text[] not null default '{}',
  video_url text, release_at timestamptz,
  sort int not null default 0,
  search_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (price_status <> 'confirmed' or price_minor is not null)
);
create index products_status_idx on products (status, sort);
create index products_category_idx on products (category_id);
create index products_search_idx on products using gin (search_text gin_trgm_ops);
create trigger products_touch before update on products for each row execute function touch_updated_at();
create table product_collections (
  product_id uuid not null references products on delete cascade,
  collection_id uuid not null references collections on delete cascade,
  primary key (product_id, collection_id)
);
create index product_collections_collection_idx on product_collections (collection_id);
create table product_colours (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  name text not null, slug text not null check (slug ~ '^[a-z0-9-]+$'),
  hex text not null default '#090909', hex2 text,
  stage_hex text not null default '#D9DAD6',      -- colour the storefront floods behind the garment
  sort int not null default 0,
  unique (product_id, slug)
);
create table product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  colour_id uuid references product_colours on delete cascade,
  url text not null, alt text not null default '',
  width int not null default 1000, height int not null default 1250,
  kind text not null default 'photo' check (kind in ('cutout','set','top','bottom','cap','photo')),
  sort int not null default 0
);
create index product_images_product_idx on product_images (product_id, sort);
create index product_images_colour_idx on product_images (colour_id);
create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  colour_id uuid not null references product_colours on delete cascade,
  part text not null default 'whole' check (part in ('whole','top','bottom')),
  size text not null, sku text not null unique,
  price_override_minor bigint check (price_override_minor >= 0),
  stock int not null default 0 check (stock >= 0),
  reserved int not null default 0 check (reserved >= 0),
  stock_status text not null default 'demo' check (stock_status in ('demo','confirmed')),
  low_stock_threshold int not null default 3,
  weight_grams int, sort int not null default 0,
  active boolean not null default true,
  unique (colour_id, part, size),
  check (reserved <= stock)
);
create index variants_product_idx on variants (product_id);
create table product_relations (
  product_id uuid not null references products on delete cascade,
  related_id uuid not null references products on delete cascade,
  kind text not null default 'complete_look' check (kind in ('complete_look','related')),
  primary key (product_id, related_id, kind), check (product_id <> related_id)
);
create index product_relations_related_idx on product_relations (related_id);

-- ───────────── customer state ─────────────
create table carts (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid unique, user_id uuid unique references users on delete cascade,
  coupon_code text,
  updated_at timestamptz not null default now(),
  check (visitor_id is not null or user_id is not null)
);
create table cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references carts on delete cascade,
  variant_id uuid not null references variants on delete cascade,
  bottom_variant_id uuid references variants on delete cascade,
  quantity int not null check (quantity between 1 and 20),
  saved_for_later boolean not null default false,
  created_at timestamptz not null default now(),
  unique nulls not distinct (cart_id, variant_id, bottom_variant_id)
);
create index cart_items_variant_idx on cart_items (variant_id);
create table wishlist_items (
  id uuid primary key default gen_random_uuid(),
  visitor_id uuid, user_id uuid references users on delete cascade,
  product_id uuid not null references products on delete cascade,
  colour_id uuid references product_colours on delete cascade,
  created_at timestamptz not null default now(),
  check (visitor_id is not null or user_id is not null)
);
create unique index wishlist_visitor_key on wishlist_items (visitor_id, product_id) where user_id is null;
create unique index wishlist_user_key on wishlist_items (user_id, product_id) where user_id is not null;

-- ───────────── shipping & discounts ─────────────
create table shipping_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  countries text[] not null default '{}',         -- ISO codes; {*} means everywhere else
  states text[] not null default '{}',            -- empty means every state
  sort int not null default 0, active boolean not null default true
);
create table shipping_methods (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references shipping_zones on delete cascade,
  name text not null,
  kind text not null default 'standard' check (kind in ('standard','express','pickup')),
  rate_minor bigint check (rate_minor >= 0),
  per_kg_minor bigint not null default 0 check (per_kg_minor >= 0),
  free_over_minor bigint check (free_over_minor >= 0),
  min_days int, max_days int,                     -- shown only when set
  rate_status text not null default 'demo' check (rate_status in ('demo','confirmed')),
  sort int not null default 0, active boolean not null default true
);
create index shipping_methods_zone_idx on shipping_methods (zone_id);
create table coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  kind text not null check (kind in ('percent','fixed','free_shipping')),
  value bigint not null default 0 check (value >= 0),  -- percent, or minor units
  min_order_minor bigint not null default 0,
  max_uses int, max_uses_per_customer int,
  product_id uuid references products on delete cascade,
  collection_id uuid references collections on delete cascade,
  first_order_only boolean not null default false,
  starts_at timestamptz, ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (kind <> 'percent' or value between 1 and 100)
);

-- ───────────── orders & payments ─────────────
create sequence order_number_seq start 1001;
create table orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('YL-' || nextval('order_number_seq')),
  access_token text not null unique,
  checkout_key uuid not null unique,              -- stops a double submit creating two orders
  user_id uuid references users on delete set null,
  mode text not null check (mode in ('sandbox','live')),
  email text not null, phone text not null, full_name text not null,
  shipping_address jsonb not null, billing_address jsonb,
  shipping_method_id uuid references shipping_methods on delete set null,
  shipping_label text not null default '', delivery_notes text not null default '',
  gift_message text not null default '', gift_wrap boolean not null default false, gift_receipt boolean not null default false,
  currency text not null default 'NGN',
  subtotal_minor bigint not null check (subtotal_minor >= 0),
  discount_minor bigint not null default 0 check (discount_minor >= 0),
  shipping_minor bigint not null default 0 check (shipping_minor >= 0),
  gift_minor bigint not null default 0 check (gift_minor >= 0),
  tax_minor bigint not null default 0 check (tax_minor >= 0),
  total_minor bigint not null check (total_minor >= 0),
  coupon_code text,
  payment_status text not null default 'pending' check (payment_status in ('pending','paid','failed','partially_refunded','refunded')),
  fulfilment_status text not null default 'awaiting_payment' check (fulfilment_status in ('awaiting_payment','confirmed','processing','packed','shipped','out_for_delivery','delivered','cancelled','returned')),
  needs_attention text,
  paid_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (total_minor = subtotal_minor - discount_minor + shipping_minor + gift_minor + tax_minor)
);
create index orders_user_idx on orders (user_id);
create index orders_created_idx on orders (mode, created_at desc);
create index orders_email_idx on orders (email);
create trigger orders_touch before update on orders for each row execute function touch_updated_at();
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  product_id uuid references products on delete set null,
  variant_id uuid references variants on delete set null,
  bottom_variant_id uuid references variants on delete set null,
  product_name text not null, product_slug text not null, colour_name text not null, size_label text not null,
  sku text not null, image_url text,
  unit_price_minor bigint not null check (unit_price_minor >= 0),
  price_status text not null, quantity int not null check (quantity > 0)
);
create index order_items_order_idx on order_items (order_id);
create index order_items_product_idx on order_items (product_id);
create table order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  type text not null, message text not null default '',
  customer_visible boolean not null default true,
  actor_id uuid references users on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on order_events (order_id, created_at);
create table inventory_reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  variant_id uuid not null references variants on delete cascade,
  quantity int not null check (quantity > 0),
  status text not null default 'held' check (status in ('held','consumed','released')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index reservations_order_idx on inventory_reservations (order_id);
create index reservations_held_idx on inventory_reservations (expires_at) where status = 'held';
create table inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references variants on delete cascade,
  delta int not null, stock_after int not null,
  reason text not null check (reason in ('sale','restock','adjustment','return','seed','import')),
  order_id uuid references orders on delete set null,
  actor_id uuid references users on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index movements_variant_idx on inventory_movements (variant_id, created_at desc);
create table coupon_usages (
  coupon_id uuid not null references coupons on delete cascade,
  order_id uuid not null references orders on delete cascade,
  email text not null, amount_minor bigint not null,
  created_at timestamptz not null default now(),
  primary key (coupon_id, order_id)
);
create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  provider text not null check (provider in ('sandbox','paystack')),
  reference text not null unique,
  amount_minor bigint not null, currency text not null,
  status text not null default 'pending' check (status in ('pending','success','failed','abandoned')),
  channel text, failure_reason text, authorization_url text,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index payments_order_idx on payments (order_id);
create table payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null, event_key text not null,
  reference text, type text not null, payload jsonb not null,
  outcome text, created_at timestamptz not null default now(),
  unique (provider, event_key)
);
create table refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  payment_id uuid references payments on delete set null,
  amount_minor bigint not null check (amount_minor > 0),
  reason text not null default '',
  method text not null default 'recorded' check (method in ('recorded','paystack')),
  provider_reference text,
  actor_id uuid references users on delete set null,
  created_at timestamptz not null default now()
);
create index refunds_order_idx on refunds (order_id);
create table shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders on delete cascade,
  courier text not null default '', tracking_number text not null default '', tracking_url text not null default '',
  updated_at timestamptz not null default now()
);
create table return_requests (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  kind text not null check (kind in ('return','exchange')),
  reason text not null,
  status text not null default 'open' check (status in ('open','approved','declined','completed')),
  staff_notes text not null default '',
  created_at timestamptz not null default now()
);

-- ───────────── engagement & content ─────────────
create table reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  order_item_id uuid not null unique references order_items on delete cascade, -- verified purchases only
  author_name text not null, rating int not null check (rating between 1 and 5),
  body text not null default '', image_url text,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);
create index reviews_product_idx on reviews (product_id, status);
create table restock_requests (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references variants on delete cascade,
  email text not null,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index restock_open_key on restock_requests (variant_id, email) where notified_at is null;
create table drop_signups (
  collection_id uuid not null references collections on delete cascade,
  email text not null, notified_at timestamptz, created_at timestamptz not null default now(),
  primary key (collection_id, email)
);
create table newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique, topics text[] not null default '{drops,restocks,releases,offers}',
  consent_text text not null, consented_at timestamptz not null default now(),
  unsubscribe_token text not null unique, unsubscribed_at timestamptz,
  created_at timestamptz not null default now()
);
create table lookbook_entries (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique, title text not null, caption text not null default '',
  image_url text, image_top_url text, image_bottom_url text,
  stage_hex text not null default '#D9DAD6',
  shoppable boolean not null default false,
  sort int not null default 0, published boolean not null default true
);
create table lookbook_hotspots (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references lookbook_entries on delete cascade,
  product_id uuid not null references products on delete cascade,
  colour_id uuid references product_colours on delete set null,
  x numeric not null check (x between 0 and 100), y numeric not null check (y between 0 and 100)
);
create index hotspots_entry_idx on lookbook_hotspots (entry_id);
create table faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null, answer text not null, sort int not null default 0, published boolean not null default false
);
create table content (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create table enquiries (
  id uuid primary key default gen_random_uuid(),
  topic text not null, name text not null, email text not null, phone text not null default '',
  message text not null, order_number text not null default '',
  status text not null default 'open' check (status in ('open','answered','closed')),
  staff_notes text not null default '',
  created_at timestamptz not null default now()
);
create table emails (                               -- outbox and delivery log
  id uuid primary key default gen_random_uuid(),
  template text not null, to_email text not null, subject text not null, html text not null,
  status text not null check (status in ('preview','sent','failed')),
  provider_id text, error text, dedupe_key text unique,
  created_at timestamptz not null default now()
);
create index emails_created_idx on emails (created_at desc);
create table audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references users on delete set null, actor_email text not null default '',
  action text not null, entity text not null, entity_id text, details jsonb,
  created_at timestamptz not null default now()
);
create index audit_created_idx on audit_logs (created_at desc);
