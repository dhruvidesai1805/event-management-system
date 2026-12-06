import { NextResponse, type NextRequest } from "next/server";
import { handleRouteError } from "@/lib/errors";
import { listPublishedEvents } from "@/services/eventService";
import { eventListQuerySchema } from "@/validators/common";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const query = eventListQuerySchema.parse({
      page: params.get("page") ?? undefined,
      limit: params.get("limit") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
    });
    return NextResponse.json(await listPublishedEvents(query));
  } catch (err) {
    return handleRouteError(err);
  }
}
