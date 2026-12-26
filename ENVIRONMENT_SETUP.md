# Environment

Copy `.env.example` to `.env.local`. Everything is optional on your own computer.

| Variable | Needed for | Without it |
|---|---|---|
| `DATABASE_URL` | Production | Uses the project database on port 54329 |
| `NEXT_PUBLIC_SITE_URL` | Production. Links in emails, sitemap | `http://localhost:3100` |
| `DATABASE_POOL` | Optional. Connections per server | 10 |
| `CRON_SECRET` | Scheduled jobs | `/api/cron` refuses every call |
| `PAYSTACK_SECRET_KEY` | Paystack, once Settings is switched to card | Built-in payment simulator |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sending email | Emails saved at `/admin/emails`, marked preview |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET` | Storing uploads elsewhere | Files are stored in the database |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in | Button is hidden |

Only `NEXT_PUBLIC_SITE_URL` reaches the browser. Never put `NEXT_PUBLIC_` in front of a key.

A `sk_live_` key does nothing while the store is in preview. A `sk_test_` key sends shoppers to Paystack's test page.

For tests only: `TEST_DATABASE_URL`, `E2E_DATABASE_URL`, `ALLOW_LOCAL_DB=1` (lets a production build run on a local database) and `DISABLE_RATE_LIMIT=1` (ignored in production). Do not set these on a server.
