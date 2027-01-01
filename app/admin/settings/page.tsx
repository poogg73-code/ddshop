import Link from "next/link";
import { requireAdminRole } from "@/lib/admin/auth";
import type { StoreSettings } from "@/types/database";
import StorefrontSettingsForm from "./StorefrontSettingsForm";

export default async function StoreSettingsPage() {
  const { supabase } = await requireAdminRole(["admin"]);
  const { data } = await supabase.from("store_settings").select("*").eq("id", true).maybeSingle();
  const settings = data as StoreSettings | null;
  return <main className="min-h-screen bg-cream px-4 py-8 sm:px-8"><div className="mx-auto max-w-5xl"><header className="mb-7"><p className="text-xs text-stone-500">DD SHOP / ตั้งค่าร้าน</p><h1 className="mt-1 text-3xl font-bold text-charcoal">ตั้งค่าหน้าร้าน</h1><p className="mt-1 text-sm text-stone-500">แบรนด์ โลโก้ ภาพ Hero ข้อความ และค่าจัดส่งที่ลูกค้าเห็น</p></header><nav className="mb-5 flex flex-wrap gap-2"><Link href="/admin/settings" className="rounded-full bg-charcoal px-4 py-2 text-xs text-white">หน้าร้าน</Link><Link href="/admin/settings/openbot" className="rounded-full border bg-white px-4 py-2 text-xs">OpenBot</Link><Link href="/admin/finance" className="rounded-full border bg-white px-4 py-2 text-xs">การเงิน</Link><Link href="/admin/accounting" className="rounded-full border bg-white px-4 py-2 text-xs">บัญชี</Link><Link href="/admin/tax" className="rounded-full border bg-white px-4 py-2 text-xs">ภาษี</Link></nav><StorefrontSettingsForm settings={settings} /></div></main>;
}
