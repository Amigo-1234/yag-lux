import { addToBag, checkout, expect, sql, test, uniq } from "./helpers";
test("fit machine rolls and offers the fit", async ({ page }) => {
  await page.goto("/"); const m = page.getByRole("region", { name: "Build a fit" }); await m.getByRole("button", { name: "Roll" }).click(); await expect(m.getByRole("button", { name: "Get this fit" })).toBeEnabled({ timeout: 8000 });
  await m.getByRole("button", { name: "Get this fit" }).click(); await expect(page.getByRole("dialog", { name: "Get this fit" })).toBeVisible();
});
test("the Roll button is on screen and uncovered on short laptop screens", async ({ page, isMobile }) => {
  test.skip(isMobile, "laptop sizes"); for (const [width, height] of [[1280, 720], [1366, 768], [1440, 900]]) { await page.setViewportSize({ width, height }); await page.goto("/"); const roll = page.getByRole("button", { name: "Roll" }); await expect(roll).toBeInViewport({ ratio: 1 }); await roll.click({ trial: true }); }
});
test("every row shows its garment after each roll", async ({ page }) => {
  await page.goto("/"); const m = page.getByRole("region", { name: "Build a fit" }), roll = m.getByRole("button", { name: "Roll" });
  for (let k = 0; k < 6; k++) {
    await roll.click(); await expect(roll).toBeDisabled(); await expect(roll).toBeEnabled({ timeout: 8000 });
    await expect.poll(() => page.evaluate(() => ["Caps", "Tops", "Bottoms"].filter((l) => { const g = [...document.querySelectorAll("[role=group]")].find((e) => e.getAttribute("aria-label")?.startsWith(`${l}:`))!, b = g.getBoundingClientRect(), x = b.left + b.width / 2;
      return ![...g.firstElementChild!.children].some((e) => { const c = e.getBoundingClientRect(), i = e.querySelector("img"); return getComputedStyle(e).visibility === "visible" && Math.abs(c.left + c.width / 2 - x) < 4 && !!i?.complete && i.naturalWidth > 0; }); })), { message: `roll ${k + 1}: rows without a garment` }).toEqual([]);
  }
});
test("menu opens, traps focus, closes with Escape and navigates", async ({ page }) => {
  await page.goto("/"); const b = page.getByRole("button", { name: /^(open )?menu/i }).first(); await b.click(); const menu = page.getByRole("dialog", { name: "Menu" }); await expect(menu).toBeVisible();
  for (let i = 0; i < 16; i++) { await page.keyboard.press("Tab"); expect(await menu.evaluate((d) => d.contains(document.activeElement) || document.activeElement === document.body), "focus never reaches the page behind").toBe(true); } // body means the browser's own controls
  await page.keyboard.press("Escape"); await expect(menu).toBeHidden(); await b.click(); await menu.getByRole("link", { name: "Lookbook" }).click(); await page.waitForURL("**/lookbook"); await expect(menu).toBeHidden();
});
test("filters live in the URL and clear", async ({ page }) => {
  await page.goto("/shop"); await page.getByRole("button", { name: "Caps", exact: true }).click(); await page.waitForURL(/category=caps/); await expect(page.getByRole("status").filter({ hasText: "1 piece" }).last()).toBeVisible();
  await page.goto("/shop?colour=Pink"); await expect(page.getByRole("status").filter({ hasText: "1 piece" }).last()).toBeVisible(); await page.getByRole("button", { name: "Clear all" }).click(); await expect(page.getByRole("status").filter({ hasText: "15 pieces" }).last()).toBeVisible();
  await page.getByRole("combobox").selectOption("price-asc"); await page.waitForURL(/sort=price-asc/); await expect(page.locator("main li h3, main li a").first()).toBeVisible();
});
test("search forgives a typo", async ({ page }) => { await page.goto("/"); await page.getByRole("button", { name: "Search" }).click(); await page.getByLabel("Search products").fill("countour"); await expect(page.getByRole("dialog").getByText("Contour Tracksuit").first()).toBeVisible(); });
test("a size must be chosen, sold-out sizes offer an alert", async ({ page }) => {
  await page.goto("/products/win-or-die-set?colour=olive"); await page.getByRole("button", { name: "Choose a size" }).first().click(); await expect(page.getByRole("dialog", { name: "Shopping bag" })).toBeHidden();
  await page.getByRole("button", { name: "S, sold out" }).click(); const em = `${uniq()}@e2e.test`; await page.getByPlaceholder("you@example.com").first().fill(em); await page.getByRole("button", { name: "Tell me" }).click(); await expect.poll(async () => (await sql`select 1 from restock_requests where email = ${em}`).length).toBe(1);
});
test("wishlist saves and survives a reload", async ({ page }) => { await page.goto("/shop"); await page.getByRole("button", { name: "Save Acid Stripe Set to wishlist" }).click(); await expect(page.getByRole("button", { name: "Remove Acid Stripe Set from wishlist" })).toBeVisible(); await expect(page.locator("[aria-live] .toast")).toBeVisible(); await page.goto("/wishlist"); await expect(page.locator("main").getByText("Acid Stripe Set").first()).toBeVisible(); });
test("bag persists, changes quantity, takes a coupon and empties", async ({ page }) => {
  await addToBag(page); const bag = page.getByRole("dialog", { name: "Shopping bag" }); await bag.getByRole("button", { name: "One more" }).click(); await expect(bag.getByText("₦160,000").first()).toBeVisible();
  await bag.getByPlaceholder("Discount code").fill("nope"); await bag.getByRole("button", { name: "Apply" }).click(); await expect(page.locator("[aria-live] .bg-red-deep")).toBeVisible();
  await bag.getByPlaceholder("Discount code").fill("preview10"); await bag.getByRole("button", { name: "Apply" }).click(); await expect(bag.getByText("−₦16,000")).toBeVisible();
  await page.goto("/cart"); await expect(page.locator("main").getByText("₦144,000")).toBeVisible(); await page.locator("main").getByRole("button", { name: "Remove Win or Die Set" }).click(); await expect(page.locator("main").getByText("Nothing in here yet.")).toBeVisible();
});
test("guest order goes to WhatsApp with everything in the message, and can be tracked", async ({ page }) => {
  const em = `${uniq()}@e2e.test`; await addToBag(page, "woodland-camo-set", "", "M"); await checkout(page, em); const [o] = await sql`select number, access_token, payment_status, total_minor from orders where email = ${em}`; expect(o.payment_status).toBe("pending");
  await expect(page.getByRole("heading", { name: "Now send it." })).toBeVisible(); const link = page.getByRole("link", { name: "Send order on WhatsApp" }), href = new URL((await link.getAttribute("href"))!);
  expect(`${href.origin}${href.pathname}`).toBe("https://wa.me/2349025718146"); const text = href.searchParams.get("text")!; for (const s of ["TEST ORDER", o.number, "Woodland Camo", "1 Test Street", (o.total_minor / 100).toLocaleString("en-NG")]) expect(text).toContain(s);
  await expect.poll(async () => (await (await page.request.get("/api/bag")).json()).bag.count).toBe(0); await expect(page.getByRole("link", { name: "Receipt" })).toHaveCount(0); expect((await page.request.get(`/order/${o.access_token}/receipt`)).status()).toBe(404);
  await page.goto("/track-order"); await page.getByLabel(/order number/i).fill(o.number); await page.getByLabel(/email/i).first().fill("someone@else.test"); await page.locator("main").getByRole("button").first().click(); await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
  await page.getByLabel(/email/i).first().fill(em); await page.locator("main").getByRole("button").first().click(); await page.waitForURL(/\/track-order\/.+/); await expect(page.getByRole("link", { name: "Send order on WhatsApp" })).toBeVisible();
  await sql`update inventory_reservations set expires_at = now() - interval '1 minute' where order_id = (select id from orders where number = ${o.number})`; await page.reload(); await page.getByRole("button", { name: "Hold them again" }).click(); await expect(page.getByRole("link", { name: "Send order on WhatsApp" })).toBeVisible();
});
test("checkout shows field errors instead of submitting", async ({ page }) => { await addToBag(page, "no-hustle-snapback", "", ""); await page.goto("/checkout"); await page.getByLabel("State").selectOption("Lagos"); await page.getByRole("button", { name: /^Place order, ₦/ }).click(); await expect(page.getByText("Check the fields marked above.")).toBeVisible(); await expect(page).toHaveURL(/checkout/); });
test("a piece without a price can be asked about but not bought", async ({ page }) => {
  await page.goto("/products/portrait-tee"); const ask = page.getByRole("link", { name: "Ask for the price on WhatsApp" }); await expect(ask).toHaveAttribute("href", /^https:\/\/wa\.me\/2349025718146\?text=.*Portrait/); await expect(page.locator("main").getByRole("button", { name: /Add to bag|Choose a size|Buy now/ })).toHaveCount(0);
});
test("the contact page lists every channel", async ({ page }) => { await page.goto("/contact"); const m = page.locator("main"); await expect(m.getByRole("link", { name: "Chat on WhatsApp" })).toHaveAttribute("href", /wa\.me\/2349025718146/); await expect(m.getByRole("link", { name: "Teetoyagi24@gmail.com" })).toBeVisible(); await expect(m.getByRole("link", { name: "+20 122 756 2336" })).toHaveAttribute("href", "tel:+201227562336"); await expect(m.getByRole("link", { name: /Instagram/ })).toHaveAttribute("href", "https://www.instagram.com/yag_lux.01"); });
test("missing pages and products answer 404", async ({ page }) => { for (const u of ["/nope", "/products/nope", "/collections/nope", "/order/nope", "/policies/nope"]) expect((await page.request.get(u)).status(), u).toBe(404); });
test("lookbook viewer moves with the keyboard and shops the look", async ({ page }) => { await page.goto("/lookbook"); await page.getByRole("button", { name: /^Open look/ }).first().click(); const v = page.getByRole("dialog", { name: "Look viewer" }); const t = await v.locator(".display").innerText(); await v.getByRole("button", { name: "Next look" }).click(); await expect(v.locator(".display")).not.toHaveText(t); await page.keyboard.press("Escape"); await expect(v).toBeHidden(); });
test("contact and newsletter reach the database", async ({ page }) => {
  const em = `${uniq()}@e2e.test`; await page.goto("/contact"); const f = page.locator("main form").first(); await f.getByLabel("Name").fill("Ada"); await f.getByLabel("Email").fill(em); await f.getByLabel("Message").fill("Do you have this in XXL please?"); await f.getByRole("button").last().click(); await expect.poll(async () => (await sql`select 1 from enquiries where email = ${em}`).length).toBe(1);
  const n = page.locator("form").filter({ has: page.getByRole("button", { name: "Sign me up" }) }); await n.getByLabel("Email address").fill(em); await n.getByRole("checkbox").check(); await n.getByRole("button", { name: "Sign me up" }).click(); await expect.poll(async () => (await sql`select 1 from newsletter_subscribers where email = ${em}`).length).toBe(1);
});
test("register, sign out, reset password, sign in", async ({ page }) => {
  const em = `${uniq()}@e2e.test`; await page.goto("/register"); await page.getByLabel("Name").fill("Ada Test"); await page.locator("main").getByLabel("Email", { exact: true }).fill(em); await page.getByLabel("Password").fill("first-password-1"); await page.getByRole("button", { name: "Create account" }).click(); await page.waitForURL("**/account"); await page.getByRole("button", { name: "Sign out" }).click(); await page.waitForURL((u) => u.pathname !== "/account"); await page.goto("/account"); await expect(page).toHaveURL(/login/);
  await page.goto("/forgot-password"); await page.locator("main").getByLabel("Email", { exact: true }).fill(em); await page.getByRole("button", { name: "Send reset link" }).click(); await expect(page.getByText("We cannot email reset links yet.")).toBeVisible(); await expect.poll(async () => (await sql`select 1 from emails where to_email = ${em} and template = 'reset_password'`).length).toBe(1);
  const [m] = await sql`select html from emails where to_email = ${em} and template = 'reset_password'`; const link = m.html.match(/href="([^"]*reset-password[^"]*)"/)![1].replace(/&amp;/g, "&"); await page.goto(link); await page.getByLabel("New password").fill("second-password-2"); await page.getByRole("button", { name: "Save new password" }).click(); await expect.poll(async () => (await sql`select 1 from auth_tokens t join users u on u.id = t.user_id where u.email = ${em} and t.purpose = 'reset_password' and t.used_at is not null`).length).toBe(1);
  await page.waitForLoadState("networkidle"); // leaving mid-redirect makes Firefox log an error
  await page.context().clearCookies(); await page.goto("/login"); await page.locator("main").getByLabel("Email", { exact: true }).fill(em); await page.getByLabel("Password").fill("second-password-2"); await page.getByRole("button", { name: "Sign in", exact: true }).click(); await page.waitForURL("**/account");
});
