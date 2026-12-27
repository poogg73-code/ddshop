import { Suspense } from "react";
import Link from "next/link";
import { updateStaffMember } from "./actions";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

async function AdminStaffContent() {
  await requireAdminRole(["admin"]);
  const admin = createAdminClient();
  const { data: profiles, error } = await admin.from("profiles").select("id,email,full_name,role,is_active,updated_at").in("role", ["staff", "customer"]).order("updated_at", { ascending: false });

  return <main className="min-h-screen bg-cream px-4 py-8 sm:px-8"><div className="mx-auto max-w-5xl">
    <header className="mb-8 flex items-center justify-between gap-4"><div><p className="text-sm text-stone-500">DD SHOP / หลังบ้าน</p><h1 className="text-3xl font-bold">จัดการพนักงาน</h1><p className="mt-1 text-sm text-stone-600">กำหนดสิทธิ์ staff และเปิดหรือปิดบัญชี</p></div><Link href="/admin/products" className="rounded-lg border bg-card px-4 py-2 text-sm">กลับไปสินค้า</Link></header>
    {error ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">โหลดรายชื่อไม่สำเร็จ</p> : <div className="space-y-3">{(profiles ?? []).map((profile) => <form action={updateStaffMember} key={profile.id} className="grid gap-4 rounded-xl border border-stone-200 bg-card p-4 sm:grid-cols-[minmax(0,1fr)_130px_130px_auto] sm:items-center">
      <input type="hidden" name="target_id" value={profile.id} />
      <div><h2 className="font-semibold">{profile.full_name || "ไม่ระบุชื่อ"}</h2><p className="text-sm text-stone-500">{profile.email ?? profile.id}</p></div>
      <label className="text-xs text-stone-500">Role<select name="role" defaultValue={profile.role} className="mt-1 w-full rounded-lg border p-2 text-sm"><option value="customer">customer</option><option value="staff">staff</option></select></label>
      <label className="text-xs text-stone-500">สถานะ<select name="is_active" defaultValue={String(profile.is_active)} className="mt-1 w-full rounded-lg border p-2 text-sm"><option value="true">เปิดใช้งาน</option><option value="false">ปิดใช้งาน</option></select></label>
      <button className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white">บันทึก</button>
    </form>)}{profiles?.length === 0 && <p className="rounded-xl border bg-card p-5 text-sm text-stone-500">ยังไม่มีบัญชีพนักงานหรือลูกค้าให้จัดการ</p>}</div>}
  </div></main>;
}

export default function AdminStaffPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-cream p-8 text-sm text-stone-500">กำลังโหลด...</main>}>
      <AdminStaffContent />
    </Suspense>
  );
}
