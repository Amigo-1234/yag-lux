# Handoff

## State

The store and admin are built and work end to end in preview. **It is not ready to take real orders.** The launch checklist shows 8 of 9 lines open. Most of them need facts from the client. The list of open questions is kept outside this public repository.

## Next, in order

1. Get the missing information.
2. Set up hosting, database and storage: [DEPLOYMENT.md](DEPLOYMENT.md).
3. Add Paystack and Resend test keys and place test orders.
4. Try it on an iPhone and an Android phone.
5. Enter the remaining prices, stock and rates, then go live.

## Security

- Prices, stock, discounts and totals are worked out on the server. A changed total from the browser is refused.
- Paystack payments need a valid signature, amount and currency before an order is marked paid. Card details never reach this server.
- Passwords are hashed with scrypt and session tokens are stored hashed. Changing a role signs that person out.
- Sign-in, checkout, tracking and forms are rate limited.
- Order links use long random tokens.
- Uploaded images are re-encoded, which strips hidden data and rejects disguised files.

**Worth adding:** two-step sign-in for staff, off-site error monitoring, and a review of the content security policy, which does not yet restrict scripts.

## Things that surprise people

- Next.js 16 differs from older versions. Read `AGENTS.md` before changing code.
- Uploaded files disappear on Render or Vercel unless Supabase Storage is set.
- Held stock is freed by the scheduled job, and whenever anyone starts a checkout. Without the job, items from an abandoned checkout can show as sold out for longer than they should.
- Browser tests use the last `npm run test:e2e:build`. Rebuild after changing code.
- `npm run db:seed` is for demo data. With `-- --reset` it wipes the catalogue and orders first. It refuses to reset a live store.
