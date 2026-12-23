import { findUser, toSessionUser } from "./db";
import crypto from "crypto";
import { cookies } from "next/headers";
import type { BranchSlug } from "./branches";

export type UserRole = "inspector" | "supervisor";

export interface SessionUser {
  id: number;
  username: string;
  fullName: string;
  email: string;
  branch: BranchSlug;
  region: string;
  role: UserRole;
  isBranchAdmin: boolean;
  organization: string;
  licenseNumber: string;
}

const SESSION_COOKIE_NAME = "inspectflow_session";
export function sessionSecret(): string {
  const secret = process.env.INSPECTFLOW_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32 || secret === "inspectflow-dev-local-hmac-secret-2026") {
    throw new Error("Set INSPECTFLOW_SECRET to a fresh random secret of at least 32 bytes.");
  }
  return secret;
}
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuffer = Buffer.from(keyHex, "hex");
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

interface TokenPayload {
  version: 3;
  user: SessionUser;
  exp: number;
}

export function signSessionToken(user: SessionUser): string {
  const payload: TokenPayload = {
    version: 3,
    user,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", sessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionUser | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", sessionSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as TokenPayload;
    if (parsed.version !== 3 || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed.user;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const signed = verifySessionToken(token);
  if (!signed) return null;
  const account = await findUser(signed.username);
  if (!account || account.id !== signed.id || account.email !== signed.email) return null;
  return toSessionUser(account);
}

export function getSessionCookieConfig(token: string) {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}

export function getClearSessionCookieConfig() {
  return {
    name: SESSION_COOKIE_NAME,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: 0,
  };
}
