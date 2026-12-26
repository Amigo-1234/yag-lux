# Deployment

## How it runs now

Vercel project `yag-lux` deploys every push to `main` to https://yag-lux.vercel.app. Data lives in a Neon project, also called `yag-lux`, in London, and the server functions run in London next to it (`vercel.json`). Production has `DATABASE_URL`, `DATABASE_POOL`, `CRON_SECRET` and `NEXT_PUBLIC_SITE_URL`. Preview deployments have `TEMP_DB=1` instead, so they never touch real orders.

After adding a migration, run `DATABASE_URL="..." npm run db:migrate` before pushing the code that needs it.

## Design preview without a database

Set `TEMP_DB=1` and leave `DATABASE_URL` empty. The build bakes the catalogue into an in-memory database, so every page works. Bags and wishlists travel in a cookie. Orders, messages and accounts are switched off, and there is no admin login. Use it only to look at the design.

To switch to the real thing, follow the steps below, set `DATABASE_URL` and redeploy. `TEMP_DB` is ignored once a database is set.

## 1. Database and files

1. Create a PostgreSQL database. On Neon or Supabase, use the pooler connection string and end it with `?sslmode=verify-full`.
2. From your computer, run `DATABASE_URL="..." npm run db:migrate`.
3. For the first preview only, run `DATABASE_URL="..." npm run db:seed`. It refuses to run on a live store.
4. Create the owner: `DATABASE_URL="..." npm run admin:create -- owner@example.com "Name"`.
5. Photos added in the admin are stored in the database. If you outgrow that, create a **public** Supabase Storage bucket called `media` and set the `SUPABASE_` variables; new files then go there.

## 2. App

| | Render web service | Vercel |
|---|---|---|
| Build | `npm ci --include=dev && npm run build` | Detected |
| Start | `npm start` | Detected |
| Node | 22 | 22 |

Set the production variables from [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md). The build connects to nothing, but the running site needs the database.

## 3. Connections

- **Schedule:** Vercel calls `/api/cron` once a day (`vercel.json`). In between, visits free held stock and send restock and drop emails, at most every five minutes. On another host, call it yourself with the header `Authorization: Bearer CRON_SECRET`.
- **Paystack webhook:** `https://YOURSITE/api/paystack/webhook`. Set it for test and live.
- **Resend:** verify the sending domain, then set `EMAIL_FROM`.
- **Google sign-in:** redirect address `https://YOURSITE/auth/google/callback`.

## 4. Before going live

**Paying on WhatsApp:** place an order, send it, confirm the payment in the admin, finish every line at `/admin/launch` and press **Go live**. No payment key is needed.

**Moving to Paystack:** set the key, switch **How customers pay** to card in Settings, then:

1. Use a `sk_test_` key and place one order that succeeds and one that is declined.
2. Check that the order shows as paid in the admin and that the emails arrive.
3. Finish every line at `/admin/launch`.
4. Swap in the `sk_live_` key, then have the owner approve and press **Go live**.
5. Buy something small with a real card, then refund it.

**To stop taking money:** press **Return to preview** at `/admin/launch`. Unpaid checkouts can no longer be started in live mode.

**Backups:** turn on daily backups with your database host before launch.
