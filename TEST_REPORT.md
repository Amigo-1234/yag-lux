# Test report

27 December 2026, on a Mac, against a local production build, plus one full run on the live preview site.

| Check | Result |
|---|---|
| Typecheck and lint | Clean |
| Production build | Passes |
| `npm audit` | 0 known vulnerabilities |
| Unit and integration | 55 of 55 pass |
| Browser tests (Chromium, desktop and phone size) | 70 pass, 2 skipped on purpose (desktop-only checks) |
| Shop tests in Safari's and Firefox's engines | 33 pass, 1 skipped on purpose |

## Lighthouse, mobile, simulated slow 4G

Measured on the live preview site, 27 December 2026. Home and Shop are one run each. Product is the range of three repeat runs; its first run scored 69 because of a one-off delay on the test computer or network, which did not come back.

| Page | Performance | Accessibility | Best practices | SEO | Largest paint |
|---|---|---|---|---|---|
| Home | 97 | 100 | 100 | 66 | 1.3 s |
| Shop | 99 | 100 | 100 | 69 | 1.1 s |
| Product | 97 to 99 | 100 | 100 | 69 | 1.7 to 2.0 s |

SEO is low because the preview store blocks search engines on purpose. In live mode the block was confirmed to lift.

## Covered

- **WhatsApp orders:** the message holds the right order and total, stock is held for a day then freed, only staff can confirm payment and only once, and a late payment for a sold-out piece is flagged.
- **Live site, phone size:** order, WhatsApp link, sign-in, payment confirmation, photo upload, scheduled job, blocked access for visitors. Pages answered in 0.2 to 0.3 seconds. The test order was removed.
- **Card payments, simulated:** approve, decline, retry, wrong amount, wrong currency, forged signature, and the same webhook three times at once.
- **Stock:** eight buyers racing for the last item gives exactly one sale. Abandoned orders return their stock.
- **Permissions:** every admin action refuses signed-out users and customers. Each role is held to its own area.
- **Shopping:** products without a price, contact links, fit machine, menu, filters, search, wishlist, bag, coupons, guest checkout, tracking, accounts, password reset, reviews, returns, scheduled drops.
- **Admin:** products, photo upload, prices, stock, orders, refunds, discounts, content, launch lock, closing the shop.
- **Layout:** no sideways scroll on 17 pages at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440 and 1920 px.
- **Accessibility:** automated axe checks for WCAG 2.2 AA on 18 pages.

## Not tested

- Real Paystack, Resend, Google sign-in or Supabase. No accounts were available.
- Physical phones, and the WhatsApp app itself opening with the message.
- Screen readers. Automated checks find only some accessibility problems.
- Heavy traffic.
