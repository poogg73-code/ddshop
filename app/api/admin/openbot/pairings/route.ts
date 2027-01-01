import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/admin/auth";

export const runtime = "nodejs";
const noStore = { "Cache-Control": "no-store" };

function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

export async function GET(request: Request) {
  if (!checkOrigin(request)) return NextResponse.json({ error: "Origin ไม่ตรงกับเว็บไซต์" }, { status: 403, headers: noStore });
  const { supabase } = await requireAdminRole(["admin"]);
  const { data, error } = await supabase.from("openbot_pairings").select("id,label,created_at,expires_at,revoked_at,last_used_at").order("created_at", { ascending: false }).limit(20);
  if (error) return NextResponse.json({ error: "โหลดรายการเชื่อมต่อไม่สำเร็จ; ตรวจ migration openbot-admin-settings.sql" }, { status: 503, headers: noStore });
  return NextResponse.json({ pairings: data }, { headers: noStore });
}

export async function POST(request: Request) {
  if (!checkOrigin(request)) return NextResponse.json({ error: "Origin ไม่ตรงกับเว็บไซต์" }, { status: 403, headers: noStore });
  const { supabase, user } = await requireAdminRole(["admin"]);
  let body: { label?: unknown; expires_days?: unknown };
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Expected an object");
    body = parsed as typeof body;
  } catch { return NextResponse.json({ error: "JSON ไม่ถูกต้อง" }, { status: 400, headers: noStore }); }
  const label = typeof body.label === "string" ? body.label.trim().slice(0, 80) : "AUTO MACHINE";
  const expiresDays = Number(body.expires_days);
  if (!label || !Number.isInteger(expiresDays) || expiresDays < 1 || expiresDays > 90) return NextResponse.json({ error: "ระบุชื่อเครื่องและอายุโทเคน 1–90 วัน" }, { status: 400, headers: noStore });

  const token = `ddopenbot_${randomBytes(32).toString("base64url")}`;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + expiresDays * 86_400_000).toISOString();
  const { data, error } = await supabase.from("openbot_pairings").insert({ label, token_hash: tokenHash, created_by: user.id, expires_at: expiresAt }).select("id,label,created_at,expires_at,revoked_at,last_used_at").single();
  if (error) return NextResponse.json({ error: "สร้างโทเคนไม่สำเร็จ; ตรวจ migration และสิทธิ์ Admin" }, { status: 503, headers: noStore });
  await supabase.from("admin_audit_logs").insert({ actor_id: user.id, action: "openbot.pairing_created", target_id: data.id, details: { label, expires_at: expiresAt } });
  return NextResponse.json({ pairing: data, token }, { status: 201, headers: noStore });
}
