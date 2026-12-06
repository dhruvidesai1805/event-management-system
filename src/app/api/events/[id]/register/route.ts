import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { AppError, handleRouteError } from "@/lib/errors";
import { register } from "@/services/registrationService";
import { parseObjectId } from "@/validators/common";

export async function POST(request: NextRequest, ctx: RouteContext<"/api/events/[id]/register">) {
  try {
    const user = await requireRole(
      request,
      "attendee",
      "Organizers can't register for events. Sign in with an attendee account.",
    );
    const { id } = await ctx.params;
    let eventId;
    try {
      eventId = parseObjectId(id);
    } catch {
      throw new AppError("EVENT_NOT_AVAILABLE", 404, "This event is not available.");
    }
    const registration = await register(user, eventId);
    return NextResponse.json({ registration }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
