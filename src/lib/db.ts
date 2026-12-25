import "server-only";
import postgres from "postgres";
import { tempDb, tempSocket } from "./temp-db";

const url = tempDb ? "postgres://postgres@localhost/postgres" : process.env.DATABASE_URL ?? (process.env.NODE_ENV === "production" && !process.env.ALLOW_LOCAL_DB ? "" : "postgres://yaglux@127.0.0.1:54329/yaglux");
if (!url && process.env.NEXT_PHASE !== "phase-production-build") throw new Error("DATABASE_URL is not set");

const make = () => postgres(url, {
  max: Number(process.env.DATABASE_POOL ?? 10),
  prepare: false, // works through Supabase's transaction pooler
  idle_timeout: 30,
  onnotice: () => {},
  // the in-memory engine has a single session, so it gets a single connection
  ...(tempDb ? { socket: tempSocket as never, idle_timeout: undefined, max: 1 } : {}),
  types: { bigint: { to: 20, from: [20], parse: (v: string) => Number(v), serialize: (v: number) => String(v) } },
});
const g = globalThis as unknown as { __sql?: ReturnType<typeof make> };
export const sql = (g.__sql ??= make());
export type Sql = typeof sql;
export type Tx = Parameters<Parameters<Sql["begin"]>[1]>[0];
export type Db = Sql | Tx;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const json = (v: unknown) => sql.json(v as any);
