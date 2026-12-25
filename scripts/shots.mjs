// node scripts/shots.mjs <outDir> <width>x<height>[,..] <path>[,..] [full]   screenshots in parallel; reports console errors and sideways overflow
import { chromium } from "@playwright/test";
const [out, sizes, paths, full] = process.argv.slice(2), base = process.env.BASE_URL ?? "http://localhost:3100";
const b = await chromium.launch(), jobs = sizes.split(",").flatMap((s) => paths.split(",").map((p) => [s, p]));
const one = async ([s, p]) => {
  const [width, height] = s.split("x").map(Number), c = await b.newContext({ viewport: { width, height }, hasTouch: width < 800, isMobile: width < 800 }), page = await c.newPage(), errs = [];
  await page.addInitScript(() => { try { sessionStorage.yl_in = 1; } catch {} });
  page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 300))); page.on("pageerror", (e) => errs.push(`PAGE ${e.message.slice(0, 300)}`));
  const r = await page.goto(base + p, { waitUntil: "load", timeout: 45000 }); await page.waitForTimeout(1600);
  if (full) { await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); }); await page.waitForTimeout(500); }
  const over = await page.evaluate(() => document.documentElement.scrollWidth) - width;
  await page.screenshot({ path: `${out}/${width}${p.replace(/[^\w]+/g, "_")}.png`, fullPage: !!full });
  console.log(r.status(), s, p, over > 0 ? `OVERFLOW ${over}` : "", errs.length ? errs.join(" | ") : ""); await c.close();
};
for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map((j) => one(j).catch((e) => console.log("FAIL", j.join(" "), e.message.slice(0, 200)))));
await b.close();
