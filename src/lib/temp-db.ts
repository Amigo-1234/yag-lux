import "server-only";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";

/** Design preview only: TEMP_DB=1 and no DATABASE_URL. Real Postgres held in memory, so anything visitors enter is lost when the server sleeps. */
export const tempDb = process.env.TEMP_DB === "1" && !process.env.DATABASE_URL;
let ready: Promise<string> | undefined;
async function start() {
  const [{ PGlite }, { pg_trgm }, { pgcrypto }, { PGLiteSocketServer }, file] = await Promise.all([
    import("@electric-sql/pglite"), import("@electric-sql/pglite/contrib/pg_trgm"), import("@electric-sql/pglite/contrib/pgcrypto"), import("@electric-sql/pglite-socket"), readFile(path.join(process.cwd(), "temp-db.tar.gz")),
  ]);
  const db = await PGlite.create({ loadDataDir: new Blob([new Uint8Array(file)], { type: "application/x-gzip" }), extensions: { pg_trgm, pgcrypto } }), at = path.join(tmpdir(), `yl-${randomUUID().slice(0, 8)}.sock`);
  await new PGLiteSocketServer({ db, path: at, maxConnections: 20 }).start();
  return at;
}
/** Passed to postgres.js in place of a network connection. */
export const tempSocket = async () => { const at = await (ready ??= start()); return new Promise<net.Socket>((ok, no) => { const s = net.connect(at, () => ok(s)); s.once("error", no); }); };
