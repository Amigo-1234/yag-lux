import type { NextConfig } from "next";
const supabase = process.env.SUPABASE_URL ? new URL(process.env.SUPABASE_URL) : null;
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  turbopack: { root: import.meta.dirname },
  serverExternalPackages: ["@electric-sql/pglite", "@electric-sql/pglite-socket"],
  ...(process.env.TEMP_DB === "1" && !process.env.DATABASE_URL ? { outputFileTracingIncludes: { "/**": ["./temp-db.tar.gz", "./node_modules/@electric-sql/pglite/dist/{*.wasm,*.data,pg_trgm.tar.gz,pgcrypto.tar.gz}"] } } : {}),
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  images: {
    formats: ["image/webp"], qualities: [75], minimumCacheTTL: 2678400,
    localPatterns: [{ pathname: "/products/**" }, { pathname: "/brand/**" }, { pathname: "/uploads/**" }],
    remotePatterns: supabase ? [{ protocol: "https", hostname: supabase.hostname, pathname: "/storage/v1/object/public/**" }] : [],
  },
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  async headers() {
    return [{ source: "/(.*)", headers: [
      { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }, { key: "X-Frame-Options", value: "DENY" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" }, { key: "Content-Security-Policy", value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self' https://checkout.paystack.com https://accounts.google.com" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
    ] }];
  },
};
export default config;
