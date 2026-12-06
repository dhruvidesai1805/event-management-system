import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { AppError, errors } from "@/lib/errors";
import { verifySession } from "@/lib/session";
import { User } from "@/models/User";
import type { UserRole } from "@/models/roles";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
};

function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [rawKey, ...rest] = part.trim().split("=");
    if (rawKey === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

/**
 * Resolves the signed-in user from the session cookie, or null.
 * The user is re-read from the database so deleted accounts and role changes
 * take effect immediately instead of trusting the token's claims.
 */
export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  // Read the request before anything else: touching request data is what tells
  // Next.js this handler is dynamic and must never be prerendered.
  const cookieHeader = request.headers.get("cookie");
  const token = readCookie(cookieHeader, getEnv().SESSION_COOKIE_NAME);
  if (!token) return null;
  const payload = await verifySession(token);
  if (!payload || !mongoose.Types.ObjectId.isValid(payload.sub)) return null;

  await connectDB();
  const user = await User.findById(payload.sub).lean();
  if (!user) return null;
  return { id: user._id.toString(), name: user.name, email: user.email, role: user.role };
}

export async function requireUser(request: Request): Promise<SessionUser> {
  const user = await getSessionUser(request);
  if (!user) throw errors.unauthenticated();
  return user;
}

export async function requireRole(
  request: Request,
  role: UserRole,
  message?: string,
): Promise<SessionUser> {
  const user = await requireUser(request);
  if (user.role !== role) {
    throw new AppError("FORBIDDEN", 403, message ?? `Only ${role}s can do this.`);
  }
  return user;
}
