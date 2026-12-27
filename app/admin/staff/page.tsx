import { updateStaffMember } from "./actions";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminStaffPage({ searchParams }: PageProps<"/admin/staff">) {
  const { user } = await requireAdminRole(["admin"]);
  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim().slice(0, 120);
  const admin = createAdminClient();
  let request = admin.from("profiles").select("id,email,full_name,role,is_active,updated_at").order("updated_at", { ascending: false }).limit(100);
  if (query) request = request.ilike("email", `%${query}%`);
  const { data: profiles, error } = await request;

  return <main className="min-h-screen bg-cream px-4 py-8 sm:px-8"><div className="mx-auto max-w-5xl">
    <header className="mb-6"><p className="text-sm text-stone-500">DD SHOP / หลังบ้าน</p><h1 className="text-3xl font-bold">จัดการพนักงาน</h1><p className="mt-1 text-sm text-stone-600">ค้นหาบัญชีด้วยอีเมลและกำหนด role หรือสถานะการใช้งาน</p></header>
    <form method="get" className="mb-5 flex gap-2"><input name="q" type="search" defaultValue={query} placeholder="ค้นหาจากอีเมล" className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm" /><button className="rounded-xl bg-charcoal px-5 py-3 text-sm font-medium text-white">ค้นหา</button>{query && <a href="/admin/staff" className="rounded-xl border bg-white px-4 py-3 text-sm">ล้าง</a>}</form>
    {error ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">โหลดรายชื่อไม่สำเร็จ</p> : <div className="space-y-3">{(profiles ?? []).map((profile) => <form action={updateStaffMember} key={profile.id} className="grid gap-4 rounded-xl border border-stone-200 bg-card p-4 sm:grid-cols-[minmax(0,1fr)_130px_130px_auto] sm:items-center">
      <input type="hidden" name="target_id" value={profile.id} />
      <div><h2 className="font-semibold">{profile.full_name || "ไม่ระบุชื่อ"}</h2><p className="text-sm text-stone-500">{profile.email ?? profile.id}</p></div>
      <label className="text-xs text-stone-500">Role<select name="role" defaultValue={profile.role} className="mt-1 w-full rounded-lg border p-2 text-sm"><option value="customer">customer</option><option value="staff">staff</option><option value="admin">admin</option></select></label>
      <label className="text-xs text-stone-500">สถานะ<select name="is_active" defaultValue={String(profile.is_active)} className="mt-1 w-full rounded-lg border p-2 text-sm"><option value="true">เปิดใช้งาน</option><option value="false">ปิดใช้งาน</option></select></label>
      <button disabled={profile.id === user.id} className="rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50">{profile.id === user.id ? "บัญชีของคุณ" : "บันทึก"}</button>
    </form>)}{profiles?.length === 0 && <p className="rounded-xl border bg-card p-5 text-sm text-stone-500">ไม่พบบัญชีที่ตรงกับอีเมลนี้</p>}</div>}
  </div></main>;
}
