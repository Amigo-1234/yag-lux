# Handoff

## State

The store and admin are built and online with a database. Customers place an order, send it on WhatsApp, and staff confirm the payment in the admin. Paystack can be switched on later in Settings. **It is not ready to take real orders.** The launch checklist shows which lines are open. Most of them need facts from the client. The list of open questions is kept outside this public repository.

## Next, in order

1. Get the missing information.
2. Add a Resend key so emails are delivered.
3. Later, add a Paystack test key, switch to card and place test orders.
4. Try it on an iPhone and an Android phone.
5. Enter the remaining prices, stock and rates, then go live.

## Security

- Prices, stock, discounts and totals are worked out on the server. A changed total from the browser is refused.
- A WhatsApp order becomes paid only when a signed-in member of staff confirms the money arrived. Who did it is recorded.
- Paystack payments need a valid signature, amount and currency before an order is marked paid. Card details never reach this server.
- Passwords are hashed with scrypt and session tokens are stored hashed. Changing a role signs that person out.
- Sign-in, checkout, tracking and forms are rate limited.
- Order links use long random tokens.
- Uploaded images are re-encoded, which strips hidden data and rejects disguised files.

**Worth adding:** two-step sign-in for staff, off-site error monitoring, and a review of the content security policy, which does not yet restrict scripts.

## Things that surprise people

- Next.js 16 differs from older versions. Read `AGENTS.md` before changing code.
- Uploaded photos live in the database. Hosts cap one upload at about 4.5 MB, so large photos are scaled down in the browser and videos stop at 4 MB.
- WhatsApp orders hold stock for 24 hours (Settings). Expired holds are freed as people browse, at checkout, and by the daily job.
- Browser tests use the last `npm run test:e2e:build`. Rebuild after changing code.
- `npm run db:seed` is for demo data. With `-- --reset` it wipes the catalogue and orders first. It refuses to reset a live store.
