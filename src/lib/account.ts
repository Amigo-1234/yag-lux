import "server-only";
import { mergeGuest } from "./cart";
export { clearRateLimit, createSession, currentUser, destroySession, hashPassword, newToken, rateLimit, sha256, verifyPassword } from "./auth";
/** A failed merge must never block sign-in; the guest bag simply stays where it was. */
export const mergeSafe = (userId: string) => mergeGuest(userId).catch((e) => console.error("guest merge failed", e));
