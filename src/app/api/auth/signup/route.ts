import { NextResponse, type NextRequest } from "next/server";
import { handleRouteError, readJson } from "@/lib/errors";
import { setSessionCookie, signSession } from "@/lib/session";
import { signup } from "@/services/authService";
import { signupSchema } from "@/validators/auth";

export async function POST(request: NextRequest) {
  try {
    const input = signupSchema.parse(await readJson(request));
    const user = await signup(input);
    const response = NextResponse.json({ user }, { status: 201 });
    setSessionCookie(response, await signSession({ sub: user.id, role: user.role }));
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
