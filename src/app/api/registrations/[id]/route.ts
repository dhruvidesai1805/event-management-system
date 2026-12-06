import { NextResponse, type NextRequest } from "next/server";
import { requireRole } from "@/lib/auth";
import { handleRouteError } from "@/lib/errors";
import { cancel } from "@/services/registrationService";
import { parseObjectId } from "@/validators/common";

export async function DELETE(request: NextRequest, ctx: RouteContext<"/api/registrations/[id]">) {
  try {
    const user = await requireRole(request, "attendee");
    const registrationId = parseObjectId((await ctx.params).id, "Registration not found.");
    return NextResponse.json({ registration: await cancel(user, registrationId) });
  } catch (err) {
    return handleRouteError(err);
  }
}
