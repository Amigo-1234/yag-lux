// npm run admin:create -- owner@example.com "Full Name"   (password is generated unless OWNER_PASSWORD is set)
import { randomBytes, scryptSync } from "node:crypto";
import { connect } from "./db.mjs";
const [email, name = "Owner"] = process.argv.slice(2);
if (!email?.includes("@")) { console.error('Usage: npm run admin:create -- email "Name"'); process.exit(1); }
const password = process.env.OWNER_PASSWORD ?? randomBytes(12).toString("base64url");
const salt = randomBytes(16).toString("hex");
const hash = `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
const sql = connect();
await sql`insert into users (email, password_hash, full_name, role, email_verified_at) values (${email.toLowerCase()}, ${hash}, ${name}, 'owner', now())
  on conflict (email) do update set password_hash = excluded.password_hash, role = 'owner', email_verified_at = now(), disabled_at = null`;
console.log(`Owner ready: ${email}${process.env.OWNER_PASSWORD ? "" : `\nPassword (shown once): ${password}`}`);
await sql.end();
