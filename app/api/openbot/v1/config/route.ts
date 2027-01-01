import { NextResponse } from "next/server";
import { authenticateOpenbotMachine } from "@/lib/openbot/machine-auth";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await authenticateOpenbotMachine(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: { "Cache-Control": "no-store" } });
  const settings = auth.settings;
  return NextResponse.json({
    enabled: settings.enabled,
    image_upload_url: new URL("/api/openbot/v1/images", request.url).toString(),
    intake_url: new URL("/api/admin/products/drafts", request.url).toString(),
    min_images: settings.min_images,
    max_images: settings.max_images,
    require_price_source: settings.require_price_source,
    folders: { inbox: settings.watch_folder, review: settings.review_folder, completed: settings.completed_folder },
    schedule_local: settings.schedule_local,
    timezone: settings.timezone,
    publish_automatically: false,
  }, { headers: { "Cache-Control": "no-store" } });
}
