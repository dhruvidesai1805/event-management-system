import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { handleRouteError, readJson } from "@/lib/errors";
import { createEvent, listOrganizerEvents } from "@/services/eventService";
import { createEventSchema } from "@/validators/event";

export async function GET(request: NextRequest) {
  try {
    const user = await requireRole(request, "organizer");
    return NextResponse.json({ events: await listOrganizerEvents(user) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireRole(request, "organizer");
    const input = createEventSchema.parse(await readJson(request));
    return NextResponse.json({ event: await createEvent(user, input) }, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
