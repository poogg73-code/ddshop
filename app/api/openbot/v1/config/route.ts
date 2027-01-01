import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const match = request.headers.get("authorization")?.match(/^Bearer (ddopenbot_[A-Za-z0-9_-]{40,80})$/);
  if (!match) return NextResponse.json({ error: "Bearer token required" }, { status: 401, headers: { "Cache-Control": "no-store" } });
  try {
    const admin = createAdminClient();
    const tokenHash = createHash("sha256").update(match[1]).digest("hex");
    const { data: pairing } = await admin.from("openbot_pairings").select("id,expires_at,revoked_at").eq("token_hash", tokenHash).maybeSingle();
    const { data: settings } = await admin.from("openbot_settings").select("enabled,min_images,max_images,require_price_source,watch_folder,review_folder,completed_folder,schedule_local,timezone").eq("id", true).maybeSingle();
    if (!pairing || pairing.revoked_at || new Date(pairing.expires_at).getTime() <= Date.now() || !settings?.enabled) {
      return NextResponse.json({ error: "Pairing expired, revoked, or disabled" }, { status: 401, headers: { "Cache-Control": "no-store" } });
    }
    await admin.from("openbot_pairings").update({ last_used_at: new Date().toISOString() }).eq("id", pairing.id);
    return NextResponse.json({
      enabled: settings.enabled,
      intake_url: new URL("/api/admin/products/drafts", request.url).toString(),
      min_images: settings.min_images,
      max_images: settings.max_images,
      require_price_source: settings.require_price_source,
      folders: { inbox: settings.watch_folder, review: settings.review_folder, completed: settings.completed_folder },
      schedule_local: settings.schedule_local,
      timezone: settings.timezone,
      publish_automatically: false,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "OpenBot configuration unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
