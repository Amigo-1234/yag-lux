import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";
// admin upload previews are small and private, so they skip the image optimiser; /auth/google is a route handler, not a page
const config = [...next, ...ts, { ignores: [".next/**", ".next-*/**", ".data/**", "test-results/**", "playwright-report/**", "next-env.d.ts"] }, { files: ["src/components/admin/**"], rules: { "@next/next/no-img-element": "off" } }, { files: ["src/app/(store)/login/**"], rules: { "@next/next/no-html-link-for-pages": "off" } }];
export default config;
