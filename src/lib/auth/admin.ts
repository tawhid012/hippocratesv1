import "server-only";

import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { createSupabaseServiceClient } from "@/lib/supabase/server";

const ADMIN_COOKIE = "hippocrates_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 8;

// Temporary beta authentication only.
// Replace this entire module with Supabase Auth or another production-grade
// authentication provider before any production deployment.

function getSessionSecret() {
  return process.env.ADMIN_SESSION_SECRET || "hippocrates-beta-temporary-session-secret";
}

function sign(value: string) {
  return createHmac("sha256", getSessionSecret()).update(value).digest("hex");
}

function createSessionValue(username: string) {
  const expiresAt = Date.now() + SESSION_TTL_SECONDS * 1000;
  const payload = Buffer.from(JSON.stringify({ username, expiresAt })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

function verifySessionValue(value: string | undefined) {
  if (!value) return false;

  const [payload, signature] = value.split(".");
  if (!payload || !signature) return false;

  const expected = sign(payload);
  const signatureBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (signatureBuffer.length !== expectedBuffer.length) return false;
  if (!timingSafeEqual(signatureBuffer, expectedBuffer)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      expiresAt?: number;
    };
    return typeof decoded.expiresAt === "number" && decoded.expiresAt > Date.now();
  } catch {
    return false;
  }
}

export async function verifyAdminCredentials(username: string, password: string) {
  const supabase = createSupabaseServiceClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("admin_users")
        .select("username, password_hash")
        .eq("username", username)
        .maybeSingle();

      if (!error && data) {
        return bcrypt.compare(password, data.password_hash);
      }
    } catch {
      // Fall through
    }
  }

  const defaultUser = process.env.ADMIN_USERNAME || "admin";
  const defaultPass = process.env.ADMIN_PASSWORD || "admin";
  return username === defaultUser && password === defaultPass;
}

export async function createAdminSession(username: string) {
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, createSessionValue(username), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SECONDS,
    path: "/",
  });
}

export async function clearAdminSession() {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
}

export async function isAdminAuthenticated() {
  const cookieStore = await cookies();
  return verifySessionValue(cookieStore.get(ADMIN_COOKIE)?.value);
}
