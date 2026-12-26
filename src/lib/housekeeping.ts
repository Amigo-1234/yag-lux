import "server-only";
import { notifyDrops, notifyRestock } from "./notify";
import { releaseExpired } from "./orders";
import { tempDb } from "./temp-db";
/** Work that keeps the shop honest: frees expired stock holds, sends restock and release alerts. Safe to run twice. */
export async function housekeeping() { return { released: await releaseExpired(), restock: await notifyRestock(), drops: await notifyDrops() }; }
let last = 0;
/** Runs it at most every five minutes while people are browsing, because free hosting only allows one scheduled run a day. */
export async function housekeepingIfDue() {
  if (tempDb || Date.now() - last < 3e5) return;
  last = Date.now();
  await housekeeping().catch((e) => console.error("housekeeping failed", e));
}
