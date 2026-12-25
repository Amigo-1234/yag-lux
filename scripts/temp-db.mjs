// Runs before `next build`. With TEMP_DB=1 it bakes the schema and starter catalogue into temp-db.tar.gz,
// which src/lib/temp-db.ts loads into memory. For looking at the design before a real database exists.
import { writeFileSync } from "node:fs";
if (process.env.TEMP_DB === "1" && !process.env.DATABASE_URL) {
  const { PGlite } = await import("@electric-sql/pglite"), { pg_trgm } = await import("@electric-sql/pglite/contrib/pg_trgm"), { pgcrypto } = await import("@electric-sql/pglite/contrib/pgcrypto");
  const { PGLiteSocketServer } = await import("@electric-sql/pglite-socket"), { connect } = await import("./db.mjs"), { migrate } = await import("./migrate.mjs"), { seed } = await import("./seed.mjs");
  const db = await PGlite.create({ extensions: { pg_trgm, pgcrypto } }), server = new PGLiteSocketServer({ db, port: 54398, host: "127.0.0.1", maxConnections: 8 });
  await server.start(); const sql = connect("postgres://postgres@127.0.0.1:54398/postgres"); await migrate(sql); await seed(sql); await sql.end(); await server.stop();
  writeFileSync("temp-db.tar.gz", Buffer.from(await (await db.dumpDataDir("gzip")).arrayBuffer())); await db.close();
  console.log("Temporary in-memory database baked. Nothing visitors enter will be kept."); process.exit(0);
}
