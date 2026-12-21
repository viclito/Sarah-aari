import crypto from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users, type AdminPermission, type User } from "@/db/schema";

const SESSION_COOKIE_NAME = "saa_session";
const STATE_COOKIE_NAME = "saa_oauth_state";
const INTENT_COOKIE_NAME = "saa_oauth_intent";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

export type SessionRole = "customer" | "student" | "admin" | "super_admin";
export type OAuthIntent = "portal" | "shop";

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET || process.env.GOOGLE_CLIENT_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured.");
  }
  return secret;
}

function signPayload(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(payloadB64)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a);
  const bBuf = Buffer.from(b);
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function shouldUseSecureCookie(): boolean {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "";
  return appUrl.startsWith("https://");
}

export function createSessionToken(userId: number, role: SessionRole): string {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = Buffer.from(JSON.stringify({ uid: userId, role, exp })).toString("base64url");
  const sig = signPayload(payload);
  return `${payload}.${sig}`;
}

export function verifySessionToken(
  token: string
): { uid: number; role: SessionRole; exp: number } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = signPayload(payload);
  if (!safeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (
      typeof parsed?.uid !== "number" ||
      typeof parsed?.exp !== "number" ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setSessionCookie(userId: number, role: SessionRole) {
  const token = createSessionToken(userId, role);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(
  password: string,
  storedHash: string | null | undefined
): boolean {
  if (!storedHash || !storedHash.startsWith("scrypt$")) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3) return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashOtp(email: string, otp: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(`otp:${email.trim().toLowerCase()}:${otp.trim()}`)
    .digest("hex");
}

export function verifyOtpHash(email: string, otp: string, storedHash: string): boolean {
  const computed = hashOtp(email, otp);
  return safeEqual(computed, storedHash);
}

export async function setOAuthStateCookie(state: string, intent: OAuthIntent = "portal") {
  const cookieStore = await cookies();
  cookieStore.set(STATE_COOKIE_NAME, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 60 * 10,
  });
  cookieStore.set(INTENT_COOKIE_NAME, intent, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 60 * 10,
  });
}

export async function consumeOAuthStateCookie(receivedState: string | null): Promise<boolean> {
  const cookieStore = await cookies();
  const stored = cookieStore.get(STATE_COOKIE_NAME)?.value;
  cookieStore.delete(STATE_COOKIE_NAME);
  if (!stored || !receivedState) return false;
  return safeEqual(stored, receivedState);
}

export async function consumeOAuthIntentCookie(): Promise<OAuthIntent> {
  const cookieStore = await cookies();
  const intent = cookieStore.get(INTENT_COOKIE_NAME)?.value;
  cookieStore.delete(INTENT_COOKIE_NAME);
  return intent === "shop" ? "shop" : "portal";
}

export async function getSessionUser(): Promise<User | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const claims = verifySessionToken(token);
    if (!claims) return null;

    const db = getDb();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, claims.uid))
      .limit(1);

    return user ?? null;
  } catch {
    return null;
  }
}

export function isSuperAdminEmail(email: string): boolean {
  const superAdmin = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(superAdmin && email.trim().toLowerCase() === superAdmin);
}

export function isSuperAdminUser(user: Pick<User, "email" | "role"> | null): boolean {
  if (!user) return false;
  return isSuperAdminEmail(user.email) && user.role === "super_admin";
}

export function isApprovedAdminUser(
  user: Pick<User, "email" | "role" | "adminStatus"> | null
): boolean {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  return user.role === "admin" && user.adminStatus === "approved";
}

export function hasAdminPermission(
  user: Pick<User, "email" | "role" | "adminStatus" | "adminPermissions"> | null,
  permission?: AdminPermission
): boolean {
  if (!user) return false;
  if (isSuperAdminUser(user)) return true;
  if (permission === "team") return false;
  if (!isApprovedAdminUser(user)) return false;
  if (!permission) return true;
  return (user.adminPermissions ?? []).includes(permission);
}

export async function requireInstructor(permission?: AdminPermission) {
  const user = await getSessionUser();
  if (!user) {
    return { error: "Unauthorized" as const, status: 401 as const, user: null };
  }
  if (!hasAdminPermission(user, permission)) {
    return {
      error:
        permission === "team"
          ? ("Super Admin access required" as const)
          : ("Insufficient admin permissions" as const),
      status: 403 as const,
      user: null,
    };
  }
  return { error: null, status: 200 as const, user };
}

export async function requireSuperAdmin() {
  return requireInstructor("team");
}
