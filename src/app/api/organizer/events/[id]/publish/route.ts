import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";
import { publishEvent } from "@/services/eventService";
import { parseObjectId } from "@/validators/common";

export async function POST(
  request: NextRequest,
  ctx: RouteContext<"/api/organizer/events/[id]/publish">,
) {
  try {
    const user = await requireRole(request, "organizer");
    const eventId = parseObjectId((await ctx.params).id, "Event not found.");
    return NextResponse.json({ event: await publishEvent(user, eventId) });
  } catch (err) {
    return handleRouteError(err);
  }
}
