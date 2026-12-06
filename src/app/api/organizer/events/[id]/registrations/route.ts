import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";
import { listEventRegistrations } from "@/services/eventService";
import { parseObjectId } from "@/validators/common";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/organizer/events/[id]/registrations">,
) {
  try {
    const user = await requireRole(request, "organizer");
    const eventId = parseObjectId((await ctx.params).id, "Event not found.");
    return NextResponse.json({ registrations: await listEventRegistrations(user, eventId) });
  } catch (err) {
    return handleRouteError(err);
  }
}
