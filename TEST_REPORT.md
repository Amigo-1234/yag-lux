# Test report

25 December 2026, on a Mac, against a local production build with the payment simulator.

| Check | Result |
|---|---|
| Typecheck and lint | Clean |
| Production build | Passes |
| `npm audit` | 0 known vulnerabilities |
| Unit and integration | 45 of 45 pass |
| Browser tests (Chromium, desktop and phone size) | 65 pass, 1 skipped on purpose (the width sweep runs once, on desktop) |

## Lighthouse, mobile, simulated slow 4G

Home is the range of three runs, the others are one run each, on localhost. A real server adds network time, so measure again after deployment.

| Page | Performance | Accessibility | Best practices | SEO | Largest paint |
|---|---|---|---|---|---|
| Home | 89 to 95 | 100 | 100 | 66 | 3.0 to 3.8 s |
| Shop | 95 | 100 | 100 | 69 | 3.0 s |
| Product | 92 | 100 | 100 | 69 | 3.4 s |

SEO is low because the preview store blocks search engines on purpose. In live mode the block was confirmed to lift. Largest paint is above Google's 2.5 s target on all three pages.

## Covered

- **Payments:** approve, decline, retry, wrong amount, wrong currency, forged signature, and the same webhook three times at once.
- **Stock:** eight buyers racing for the last item gives exactly one sale. Abandoned orders return their stock.
- **Permissions:** every admin action refuses signed-out users and customers. Each role is held to its own area.
- **Shopping:** products without a price, contact links, fit machine, menu, filters, search, wishlist, bag, coupons, guest checkout, tracking, accounts, password reset, reviews, returns, scheduled drops.
- **Admin:** products, photo upload, prices, stock, orders, refunds, discounts, content, launch lock, closing the shop.
- **Layout:** no sideways scroll on 17 pages at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440 and 1920 px.
- **Accessibility:** automated axe checks for WCAG 2.2 AA on 18 pages.

## Not tested

- Real Paystack, Resend, Google sign-in, Supabase or any hosting. No accounts were available.
- Safari, Firefox and physical phones.
- Screen readers. Automated checks find only some accessibility problems.
- Heavy traffic.
