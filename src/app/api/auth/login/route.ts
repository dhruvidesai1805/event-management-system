import { NextResponse, type NextRequest } from "next/server";
import { handleRouteError, readJson } from "@/lib/errors";
import { setSessionCookie, signSession } from "@/lib/session";
import { login } from "@/services/authService";
import { loginSchema } from "@/validators/auth";

export async function POST(request: NextRequest) {
  try {
    const input = loginSchema.parse(await readJson(request));
    const user = await login(input);
    const response = NextResponse.json({ user });
    setSessionCookie(response, await signSession({ sub: user.id, role: user.role }));
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
