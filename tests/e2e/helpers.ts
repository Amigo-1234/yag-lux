import { expect, test as base, type Page } from "@playwright/test";
import { connect } from "../../scripts/db.mjs";
export { expect };
export const sql = connect(process.env.E2E_DATABASE_URL!);
/** Each test gets its own address, so the rate limits are real but tests do not trip over each other. */
let n = 0;
export const test = base.extend<{ errors: string[] }>({
  context: async ({ context }, provide, info) => { await context.setExtraHTTPHeaders({ "x-forwarded-for": `10.${info.parallelIndex}.${process.pid % 250}.${n++ % 250}` }); await context.addInitScript(() => { try { sessionStorage.yl_in = "1"; } catch {} }); await provide(context); },
  errors: [async ({ page }, provide) => { const e: string[] = []; page.on("pageerror", (x) => e.push(x.message)); page.on("console", (m) => { if (m.type() === "error" && !/status of (4\d\d)/.test(m.text())) e.push(m.text()); }); await provide(e); expect(e, "browser errors").toEqual([]); }, { auto: true }],
});
export const uniq = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export async function signIn(page: Page, role: string) { await page.goto("/admin/login"); await page.getByLabel("Email").fill(`${role}@e2e.test`); await page.getByLabel("Password").fill("e2e-password-1"); await page.getByRole("button", { name: "Sign in" }).click(); await page.waitForURL(/\/admin(\/no-access)?$/); }
export async function addToBag(page: Page, slug = "win-or-die-set", colour = "royal", size = "M") {
  await page.goto(`/products/${slug}?colour=${colour}`); if (size) await page.getByRole("button", { name: size, exact: true }).click();
  await page.getByRole("button", { name: "Add to bag" }).first().click(); await expect(page.getByRole("dialog", { name: "Shopping bag" })).toBeVisible();
}
export async function checkout(page: Page, email: string) {
  await page.goto("/checkout"); await page.getByLabel("Full name").fill("Ada Test"); await page.getByLabel("Email", { exact: true }).first().fill(email); await page.getByLabel("Phone").fill("08030000000");
  await page.getByLabel("State").selectOption("Lagos"); await page.getByLabel("City").fill("Ikeja"); await page.getByLabel("Delivery address").fill("1 Test Street");
  const pay = page.getByRole("button", { name: /^Pay ₦/ }); await expect(pay).toBeEnabled(); await pay.click(); await page.waitForURL(/\/pay\/sandbox\//);
}
