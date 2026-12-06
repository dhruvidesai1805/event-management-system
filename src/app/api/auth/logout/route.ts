import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/errors";
import { clearSessionCookie } from "@/lib/session";

export async function POST() {
  try {
    const response = NextResponse.json({ ok: true });
    clearSessionCookie(response);
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
