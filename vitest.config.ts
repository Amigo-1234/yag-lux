import path from "node:path";
import { defineConfig } from "vitest/config";
export default defineConfig({
  resolve: { alias: { "@": path.resolve("src"), "server-only": path.resolve("tests/stubs/empty.ts"), "next/headers": path.resolve("tests/stubs/headers.ts"), "next/cache": path.resolve("tests/stubs/cache.ts"), "next/navigation": path.resolve("tests/stubs/navigation.ts") } },
  test: { include: ["tests/**/*.test.ts"], globalSetup: "tests/setup.ts", fileParallelism: false, env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://yaglux@127.0.0.1:54329/yaglux_test", PAYSTACK_SECRET_KEY: "", RESEND_API_KEY: "", PAYSTACK_SKIP_REVERIFY: "1" } },
});
