import { SignJWT, jwtVerify } from "jose";
import type { NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import type { UserRole } from "@/models/roles";

export type SessionPayload = { sub: string; role: UserRole };

function secretKey() {
  return new TextEncoder().encode(getEnv().JWT_SECRET);
}

export async function signSession(payload: SessionPayload): Promise<string> {
  const { SESSION_TTL_HOURS } = getEnv();
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_HOURS}h`)
    .sign(secretKey());
}

export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return null;
    const role = payload.role;
    if (role !== "organizer" && role !== "attendee") return null;
    return { sub: payload.sub, role };
  } catch {
    return null;
  }
}

function cookieOptions(maxAgeSeconds: number) {
  const { NODE_ENV } = getEnv();
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function setSessionCookie(response: NextResponse, token: string) {
  const { SESSION_COOKIE_NAME, SESSION_TTL_HOURS } = getEnv();
  response.cookies.set(SESSION_COOKIE_NAME, token, cookieOptions(SESSION_TTL_HOURS * 3600));
}

export function clearSessionCookie(response: NextResponse) {
  const { SESSION_COOKIE_NAME } = getEnv();
  response.cookies.set(SESSION_COOKIE_NAME, "", cookieOptions(0));
}
