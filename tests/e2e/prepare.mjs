// Fresh database for every run. Refuses any database whose name does not contain "test".
import { randomBytes, scryptSync } from "node:crypto";
import { connect } from "../../scripts/db.mjs";
import { migrate } from "../../scripts/migrate.mjs";
import { seed } from "../../scripts/seed.mjs";
const url = new URL(process.env.DATABASE_URL), name = url.pathname.slice(1); if (!/^\w*test\w*$/.test(name)) throw new Error(`Refusing to reset ${name}`);
const root = new URL(url); root.pathname = "/postgres"; const admin = connect(root.href); if (!(await admin`select 1 from pg_database where datname = ${name}`).length) await admin.unsafe(`create database ${name}`); await admin.end();
const sql = connect(url.href); await sql.unsafe("drop schema public cascade; create schema public"); await migrate(sql); await seed(sql);
const hash = (p) => { const s = randomBytes(16).toString("hex"); return `${s}:${scryptSync(p, s, 64).toString("hex")}`; };
for (const role of ["owner", "administrator", "order_manager", "inventory_manager"]) await sql`insert into users (email, full_name, role, password_hash, email_verified_at) values (${`${role}@e2e.test`}, ${role}, ${role}, ${hash("e2e-password-1")}, now())`;
await sql.end();
