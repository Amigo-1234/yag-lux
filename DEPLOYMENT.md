# Deployment

## Design preview without a database

Set `TEMP_DB=1` and leave `DATABASE_URL` empty. The build bakes the catalogue into an in-memory database, so every page works. Bags and wishlists travel in a cookie. Orders, messages and accounts are switched off, and there is no admin login. Use it only to look at the design.

To switch to the real thing, follow the steps below, set `DATABASE_URL`, delete `TEMP_DB` and redeploy.

## 1. Database and files

1. Create a PostgreSQL database. On Supabase, use the pooler connection string.
2. From your computer, run `DATABASE_URL="..." npm run db:migrate`.
3. For the first preview only, run `DATABASE_URL="..." npm run db:seed`. It refuses to run on a live store.
4. Create the owner: `DATABASE_URL="..." npm run admin:create -- owner@example.com "Name"`.
5. In Supabase Storage, create a **public** bucket called `media`. Uploads on Render or Vercel disks are lost on each deploy, so this is required.

## 2. App

| | Render web service | Vercel |
|---|---|---|
| Build | `npm ci --include=dev && npm run build` | Detected |
| Start | `npm start` | Detected |
| Node | 22 | 22 |

Set the production variables from [ENVIRONMENT_SETUP.md](ENVIRONMENT_SETUP.md). The build connects to nothing, but the running site needs the database.

## 3. Connections

- **Schedule:** call `https://YOURSITE/api/cron` every 5 to 10 minutes with the header `Authorization: Bearer CRON_SECRET`. It frees held stock and sends restock and drop emails.
- **Paystack webhook:** `https://YOURSITE/api/paystack/webhook`. Set it for test and live.
- **Resend:** verify the sending domain, then set `EMAIL_FROM`.
- **Google sign-in:** redirect address `https://YOURSITE/auth/google/callback`.

## 4. Before going live

1. Use a `sk_test_` key and place one order that succeeds and one that is declined.
2. Check that the order shows as paid in the admin and that the emails arrive.
3. Finish every line at `/admin/launch`.
4. Swap in the `sk_live_` key, then have the owner approve and press **Go live**.
5. Buy something small with a real card, then refund it.

**To stop taking money:** press **Return to preview** at `/admin/launch`. Unpaid checkouts can no longer be started in live mode.

**Backups:** turn on daily backups with your database host before launch.
