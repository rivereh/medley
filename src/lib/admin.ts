import "server-only";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { db } from "./db";

// The admin panel (/admin) is behind one password, set on first visit.
//
// - The password is stored as a salted scrypt hash, never as plain text.
// - Signing in sets an HTTP-only cookie holding an expiry time signed with a
//   secret kept in the database (so it can't be forged or extended).
// - Forgot it? Start Medley with MEDLEY_RESET_ADMIN=1 to set a new one, then
//   remove that setting again.

const scrypt = promisify(crypto.scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const ADMIN_COOKIE = "medley-admin";
const SESSION_MS = 12 * 60 * 60 * 1000;
export const MIN_PASSWORD_LENGTH = 6;

async function getConfig() {
  return db.appConfig.upsert({
    where: { id: 1 },
    update: {},
    create: { id: 1, sessionSecret: crypto.randomBytes(32).toString("hex") },
  });
}

async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

async function passwordMatches(password: string, stored: string) {
  const [saltHex, hashHex] = stored.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

/** Whether an admin password exists (MEDLEY_RESET_ADMIN=1 asks for a new one). */
export async function isAdminSetUp() {
  if (process.env.MEDLEY_RESET_ADMIN === "1") return false;
  return Boolean((await getConfig()).adminPasswordHash);
}

const sign = (secret: string, value: string) =>
  crypto.createHmac("sha256", secret).update(value).digest("hex");

/** Whether this browser is signed in to the admin panel. */
export async function isAdmin() {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature || Number(expires) < Date.now()) return false;
  const expected = sign((await getConfig()).sessionSecret, expires);
  return (
    signature.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  );
}

/** Throws unless signed in: every admin action starts with this. */
export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Not signed in to the admin panel.");
}

async function startSession(secret: string) {
  const expires = String(Date.now() + SESSION_MS);
  (await cookies()).set(ADMIN_COOKIE, `${expires}.${sign(secret, expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MS / 1000,
  });
}

export async function endSession() {
  (await cookies()).delete(ADMIN_COOKIE);
}

/**
 * Sets the admin password and signs this browser in. A new session secret
 * signs every other browser out.
 */
export async function setAdminPassword(password: string) {
  const sessionSecret = crypto.randomBytes(32).toString("hex");
  await getConfig();
  await db.appConfig.update({
    where: { id: 1 },
    data: { adminPasswordHash: await hashPassword(password), sessionSecret },
  });
  await startSession(sessionSecret);
}

// Wrong passwords are slowed down, more with each recent failure, so the
// password can't be guessed quickly. (Kept in memory: resets on restart.)
let failures = 0;
let lastFailure = 0;

/** Checks the password and signs in. False if it's wrong. */
export async function signIn(password: string) {
  if (Date.now() - lastFailure > 15 * 60 * 1000) failures = 0;
  const config = await getConfig();
  const ok = Boolean(config.adminPasswordHash) && (await passwordMatches(password, config.adminPasswordHash!));
  if (!ok) {
    failures++;
    lastFailure = Date.now();
    await new Promise((r) => setTimeout(r, Math.min(failures, 10) * 500));
    return false;
  }
  failures = 0;
  await startSession(config.sessionSecret);
  return true;
}

/** Checks the current password without signing in (for changing it). */
export async function checkAdminPassword(password: string) {
  const config = await getConfig();
  return Boolean(config.adminPasswordHash) && passwordMatches(password, config.adminPasswordHash!);
}
