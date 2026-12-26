import { addToBag, checkout, expect, signIn, sql, test, uniq } from "./helpers";
// These change the whole store, so they run on their own after everything else (see playwright.config.ts).
test.describe.configure({ mode: "serial" });
test("a scheduled drop counts down and cannot be bought early", async ({ page }) => {
  const [c] = await sql`select id from collections where slug = 'win-or-die'`, at = new Date(Date.now() + 864e5); await sql`update collections set release_at = ${at} where id = ${c.id}`; await sql`update products set release_at = ${at} where slug = 'win-or-die-set'`;
  try { await page.goto("/collections/win-or-die"); await expect(page.getByText(/hours|hrs/i).first()).toBeVisible(); await page.goto("/products/win-or-die-set"); await expect(page.getByRole("button", { name: "Not released yet" }).first()).toBeDisabled(); }
  finally { await sql`update collections set release_at = null where id = ${c.id}`; await sql`update products set release_at = null where slug = 'win-or-die-set'`; }
});
test("a delivered order can be reviewed once approved, and returned", async ({ page }) => {
  const [o] = await sql`select o.id, o.access_token, i.product_slug from orders o join order_items i on i.order_id = o.id where o.fulfilment_status = 'delivered' limit 1`; await page.goto(`/track-order/${o.access_token}`);
  await page.getByText("Review your pieces").click(); await page.getByRole("radio", { name: "5" }).check(); await page.getByLabel("Name to show").fill("Verified Ada"); await page.getByLabel("Your review (optional)").fill("Heavy and clean."); await page.getByRole("button", { name: "Send review" }).click(); await expect.poll(async () => (await sql`select status from reviews where author_name = 'Verified Ada'`)[0]?.status).toBe("pending");
  await page.getByText("Return or exchange").click(); await page.getByLabel("What is wrong?").fill("Need a larger size"); await page.getByRole("button", { name: "Send request" }).click(); await expect.poll(async () => (await sql`select 1 from return_requests where order_id = ${o.id}`).length).toBe(1);
  await page.goto(`/products/${o.product_slug}`); await expect(page.getByText("Heavy and clean.")).toHaveCount(0); await signIn(page, "owner"); await page.goto("/admin/reviews"); await page.locator("tbody a").first().click(); await page.getByLabel("Status").selectOption("approved"); await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForURL(/admin\/reviews$/); await page.goto(`/products/${o.product_slug}`); await expect(page.getByText("Heavy and clean.")).toBeVisible();
});
test("closing the shop shows the holding page and keeps the admin open", async ({ page }) => {
  await signIn(page, "owner"); await page.goto("/admin/settings"); await page.getByRole("button", { name: "Close the shop" }).click(); await page.getByRole("button", { name: /^Yes/ }).click(); await expect(page.getByText("The shop is closed to visitors.")).toBeVisible();
  await page.goto("/shop"); await expect(page.getByText("Back soon.")).toBeVisible(); await page.goto("/admin/settings"); await page.getByRole("button", { name: "Open the shop" }).click(); await expect(page.getByText("The shop is open.")).toBeVisible(); await page.goto("/shop"); await expect(page.getByRole("heading", { name: "Everything" })).toBeVisible();
});
test("card checkout: decline, retry, approve, receipt and tracking", async ({ page }) => {
  await sql`update settings set value = value || '{"payment_method":"card"}' where key = 'commerce'`;
  try {
  const em = `${uniq()}@e2e.test`; await addToBag(page, "woodland-camo-set", "", "M"); await checkout(page, em, "card"); await page.getByRole("button", { name: "Decline payment" }).click(); await page.waitForURL(/\/order\//);
  const [o] = await sql`select * from orders where email = ${em}`; expect(o.payment_status).not.toBe("paid");
  await page.getByRole("button", { name: "Try payment again" }).click(); await page.waitForURL(/\/pay\/sandbox\//); await page.getByRole("button", { name: "Approve payment" }).click(); await page.waitForURL(/\/order\//); await expect(page.getByRole("link", { name: "Receipt" })).toBeVisible();
  const [p] = await sql`select payment_status, fulfilment_status from orders where email = ${em}`; expect(p).toMatchObject({ payment_status: "paid", fulfilment_status: "confirmed" }); expect((await (await page.request.get("/api/bag")).json()).bag.count).toBe(0);
  await page.goto("/track-order"); await page.getByLabel(/order number/i).fill(o.number); await page.getByLabel(/email/i).first().fill("someone@else.test"); await page.locator("main").getByRole("button").first().click(); await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
  await page.getByLabel(/email/i).first().fill(em); await page.locator("main").getByRole("button").first().click(); await page.waitForURL(/\/track-order\/.+/); await expect(page.getByText("Payment confirmed").first()).toBeVisible();
  } finally { await sql`update settings set value = value || '{"payment_method":"whatsapp"}' where key = 'commerce'`; }
});
