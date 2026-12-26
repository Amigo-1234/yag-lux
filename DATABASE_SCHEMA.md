# Database

PostgreSQL 15 or newer. Full definition: [0001_init.sql](db/migrations/0001_init.sql). [0002_rls.sql](db/migrations/0002_rls.sql) turns on row level security with no policies, so the Supabase public key can read nothing. [0003_whatsapp_and_uploads.sql](db/migrations/0003_whatsapp_and_uploads.sql) adds WhatsApp payments and stored photos. The app connects as the table owner.

| Area | Tables |
|---|---|
| People | `users`, `sessions`, `auth_tokens`, `addresses`, `rate_limits` |
| Catalogue | `products`, `product_colours`, `product_images`, `variants`, `categories`, `collections`, `product_collections`, `product_relations`, `size_charts` |
| Shopping | `carts`, `cart_items`, `wishlist_items` |
| Delivery and discounts | `shipping_zones`, `shipping_methods`, `coupons`, `coupon_usages` |
| Orders | `orders`, `order_items`, `order_events`, `shipments`, `refunds`, `return_requests` |
| Payments | `payments`, `payment_events` |
| Stock | `inventory_reservations`, `inventory_movements`, `restock_requests` |
| Content | `content`, `settings`, `lookbook_entries`, `lookbook_hotspots`, `faqs`, `reviews`, `enquiries`, `newsletter_subscribers`, `drop_signups` |
| Files | `uploads` |
| Records | `emails`, `audit_logs` |

## Rules worth knowing

- Money is a whole number of kobo. ₦95,000 is `9500000`.
- `variants.stock` is what is on the shelf and `reserved` is held for unpaid orders. Available is the difference, and the database refuses `reserved > stock`.
- `price_status`, `stock_status` and `rate_status` separate demo values from confirmed ones. Live checkout accepts only confirmed.
- `orders.mode` is `sandbox` or `live`. Reports never mix them.
- `payment_events` is unique per provider event, so a repeated webhook does nothing.
- Order lines copy the name, size and price, so later product edits do not change old orders.
- Reviews need an `order_item_id`, so only buyers can write one.
