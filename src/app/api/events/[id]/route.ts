import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";
import { getPublicEvent } from "@/services/eventService";
import { parseObjectId } from "@/validators/common";

export async function GET(request: NextRequest, ctx: RouteContext<"/api/events/[id]">) {
  try {
    const eventId = parseObjectId((await ctx.params).id, "Event not found.");
    const viewer = await getSessionUser(request);
    return NextResponse.json({ event: await getPublicEvent(eventId, viewer) });
  } catch (err) {
    return handleRouteError(err);
  }
}
