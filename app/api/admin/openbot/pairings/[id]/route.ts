import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/admin/auth";

export const runtime = "nodejs";
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return NextResponse.json({ error: "Origin ไม่ตรงกับเว็บไซต์" }, { status: 403, headers: noStore });
  const { supabase, user } = await requireAdminRole(["admin"]);
  const { id } = await context.params;
  const { error } = await supabase.from("openbot_pairings").update({ revoked_at: new Date().toISOString() }).eq("id", id).is("revoked_at", null);
  if (error) return NextResponse.json({ error: "เพิกถอนเครื่องไม่สำเร็จ" }, { status: 503, headers: noStore });
  await supabase.from("admin_audit_logs").insert({ actor_id: user.id, action: "openbot.pairing_revoked", target_id: id, details: {} });
  return NextResponse.json({ revoked: true }, { headers: noStore });
}
