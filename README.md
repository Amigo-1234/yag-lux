# YAG LUX

Online store and admin for YAG LUX streetwear. Next.js 16, React 19, TypeScript, Tailwind 4, PostgreSQL, Paystack, Resend.

The store runs in **preview**: most prices are the client's, stock and delivery rates are demo values, and orders are marked as tests. Checkout finishes on WhatsApp. It cannot take real orders until the launch checklist passes.

## Run it

Needs Node 20 or newer and PostgreSQL 15 or newer (`brew install postgresql@17`).

```bash
npm install
npm run db:start      # project-only database on port 54329
npm run db:migrate
npm run db:seed       # starter catalogue
npm run admin:create -- you@example.com "Your Name"
npm run dev           # http://localhost:3100, admin at /admin
```

No keys are needed. Emails are stored at `/admin/emails` instead of being sent.

## Check it

```bash
npm run typecheck && npm run lint
npm test                                      # pricing, checkout, payments, permissions
npm run test:e2e:build && npm run test:e2e    # real browser, own database
ALL_BROWSERS=1 npm run test:e2e -- --project=safari --project=firefox
```

## Where things are

| Path | What |
|---|---|
| `src/app/(store)` | Shop pages |
| `src/app/admin` | Admin |
| `src/app/actions` | Server actions. Each checks permission itself |
| `src/lib` | Pricing, orders, payments, auth, email |
| `db/migrations` | Schema |
| `yag-images` | Original product photos. Never edited |

Read next: [HANDOFF.md](HANDOFF.md), [ADMIN_GUIDE.md](ADMIN_GUIDE.md), [DEPLOYMENT.md](DEPLOYMENT.md).
