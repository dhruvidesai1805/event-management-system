import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";
import { listMyRegistrations } from "@/services/registrationService";

export async function GET(request: NextRequest) {
  try {
    const user = await requireRole(request, "attendee");
    return NextResponse.json({ registrations: await listMyRegistrations(user) });
  } catch (err) {
    return handleRouteError(err);
  }
}
