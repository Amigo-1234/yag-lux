import { defineConfig, devices } from "@playwright/test";
/** Runs against a production build (npm run test:e2e:build first) and its own throwaway database. */
const PORT = Number(process.env.E2E_PORT ?? 3200), DATABASE_URL = process.env.E2E_DATABASE_URL ?? "postgres://yaglux@127.0.0.1:54329/yaglux_e2e_test";
process.env.E2E_DATABASE_URL = DATABASE_URL;
export default defineConfig({
  testDir: "tests/e2e", fullyParallel: true, workers: 4, timeout: 40_000, expect: { timeout: 8_000 }, reporter: [["list"]], outputDir: `test-results/${PORT}`,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "states", testMatch: /zz-states/, dependencies: ["desktop", "mobile"] }, { name: "desktop", testIgnore: /zz-states/, use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 850 } } }, { name: "mobile", testMatch: /shop|quality/, use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
    // Safari's and Firefox's engines: ALL_BROWSERS=1 npx playwright test --project=safari --project=firefox
    ...(process.env.ALL_BROWSERS ? [{ name: "safari", testMatch: /shop/, use: { ...devices["iPhone 14"] } }, { name: "firefox", testMatch: /shop/, use: { ...devices["Desktop Firefox"] } }] : [])],
  webServer: { command: `node tests/e2e/prepare.mjs && npx next start -p ${PORT}`, url: `http://localhost:${PORT}/robots.txt`, timeout: 60_000, reuseExistingServer: false, env: { DATABASE_URL, NEXT_DIST_DIR: ".next-prod", ALLOW_LOCAL_DB: "1", NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`, CRON_SECRET: "e2e-cron", PAYSTACK_SECRET_KEY: "", RESEND_API_KEY: "" } },
});
