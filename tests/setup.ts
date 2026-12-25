import { connect } from "../scripts/db.mjs";
import { migrate } from "../scripts/migrate.mjs";
import { seed } from "../scripts/seed.mjs";
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL ?? "postgres://yaglux@127.0.0.1:54329/yaglux_test";
  if (!/test/.test(new URL(url).pathname)) throw new Error("Refusing to run tests on a database whose name does not contain 'test'.");
  const sql = connect(url);
  await sql.unsafe("drop schema public cascade; create schema public");
  await migrate(sql); await seed(sql); await sql.end();
}
