import Link from "next/link";
import { requireAdminRole } from "@/lib/admin/auth";
import type { OpenbotIngestionRun, OpenbotPairing, OpenbotSettings } from "@/types/database";
import OpenbotSettingsPanel from "./OpenbotSettingsPanel";

const defaults: OpenbotSettings = { id: true, enabled: false, min_images: 2, max_images: 8, require_price_source: true, watch_folder: "01_INBOX", review_folder: "03_NEEDS_REVIEW", completed_folder: "02_DRAFT_CREATED", schedule_local: "08:30", timezone: "Asia/Bangkok", updated_by: null, updated_at: "" };

export default async function OpenbotSettingsPage() {
  const { supabase } = await requireAdminRole(["admin"]);
  const [{ data: settings }, { data: pairings }, { data: runs }] = await Promise.all([
    supabase.from("openbot_settings").select("*").eq("id", true).maybeSingle(),
    supabase.from("openbot_pairings").select("id,label,created_at,expires_at,revoked_at,last_used_at").order("created_at", { ascending: false }).limit(20),
    supabase.from("openbot_ingestion_runs").select("id,pairing_id,ingestion_key,sku,status,product_id,message,created_at").order("created_at", { ascending: false }).limit(30),
  ]);
  const origin = process.env.NEXT_PUBLIC_SITE_URL || "https://ddshop.qd-service.app";
  return <main className="min-h-screen bg-cream px-4 py-8 sm:px-8"><div className="mx-auto max-w-5xl">
    <header className="mb-7"><p className="text-xs text-stone-500">DD SHOP / ตั้งค่าร้าน / Automation</p><h1 className="mt-1 text-3xl font-bold text-charcoal">OpenBot · AUTO MACHINE</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-stone-600">ตั้งกติกาการรับสินค้าเป็น Draft, จับคู่เครื่องด้วยโทเคนสิทธิ์จำกัด และตรวจประวัติการส่งงาน สินค้าทุกชิ้นยังต้องให้พนักงานตรวจและเผยแพร่เอง</p></header>
    <nav className="mb-5 flex flex-wrap gap-2"><Link href="/admin/settings" className="rounded-full border bg-white px-4 py-2 text-xs">หน้าร้าน</Link><Link href="/admin/settings/openbot" className="rounded-full bg-charcoal px-4 py-2 text-xs text-white">OpenBot</Link><Link href="/admin/finance" className="rounded-full border bg-white px-4 py-2 text-xs">การเงิน</Link><Link href="/admin/accounting" className="rounded-full border bg-white px-4 py-2 text-xs">บัญชี</Link><Link href="/admin/tax" className="rounded-full border bg-white px-4 py-2 text-xs">ภาษี</Link></nav>
    {!settings && <p role="alert" className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">ยังอ่านค่า OpenBot ไม่ได้ ให้รัน <code>supabase/openbot-admin-settings.sql</code> ใน Supabase SQL Editor ก่อน</p>}
    <OpenbotSettingsPanel settings={(settings as OpenbotSettings | null) ?? defaults} pairings={(pairings ?? []) as Omit<OpenbotPairing, "token_hash" | "created_by">[]} runs={(runs ?? []) as OpenbotIngestionRun[]} origin={origin} />
  </div></main>;
}
