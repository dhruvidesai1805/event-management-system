import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { handleRouteError, readJson } from "@/lib/errors";
import { getOrganizerEvent, updateEvent } from "@/services/eventService";
import { parseObjectId } from "@/validators/common";
import { updateEventSchema } from "@/validators/event";

type Ctx = RouteContext<"/api/organizer/events/[id]">;

export async function GET(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireRole(request, "organizer");
    const eventId = parseObjectId((await ctx.params).id, "Event not found.");
    return NextResponse.json({ event: await getOrganizerEvent(user, eventId) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: NextRequest, ctx: Ctx) {
  try {
    const user = await requireRole(request, "organizer");
    const eventId = parseObjectId((await ctx.params).id, "Event not found.");
    const input = updateEventSchema.parse(await readJson(request));
    return NextResponse.json({ event: await updateEvent(user, eventId, input) });
  } catch (err) {
    return handleRouteError(err);
  }
}
