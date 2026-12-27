import { Suspense } from "react";
import Link from "next/link";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanupOldSoldProductImages, mergeHoldOrders } from "./actions";
import { BatchOrderSelector } from "./BatchOrderSelector";
import { SmartAddressParser } from "./SmartAddressParser";
import { TrackingControl } from "./TrackingControl";

async function AdminOrdersContent() {
  const { role } = await requireAdminRole(); const admin = createAdminClient();
  const overdueCutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [ordersResult, verifyingResult, overdueResult, readyResult] = await Promise.all([
    admin.from("orders").select("*").order("created_at", { ascending: false }).limit(200),
    admin.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "verifying"),
    admin.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "paid").eq("fulfillment_status", "unfulfilled").eq("shipping_type", "standard_ship").is("merged_into_order_id", null).lt("created_at", overdueCutoff),
    admin.from("orders").select("id,order_number").eq("payment_status", "paid").eq("fulfillment_status", "unfulfilled").eq("shipping_type", "standard_ship").is("merged_into_order_id", null).order("created_at", { ascending: true }).limit(200),
  ]);
  const { data: orders, error } = ordersResult;
  const userIds = [...new Set((orders ?? []).map((order) => order.user_id))];
  const { data: profiles } = userIds.length ? await admin.from("profiles").select("id,full_name,email").in("id", userIds) : { data: [] };
  const names = new Map((profiles ?? []).map((profile) => [profile.id, profile.full_name || profile.email || profile.id]));
  const holdGroups = new Map<string, NonNullable<typeof orders>>();
  for (const order of orders ?? []) if (order.payment_status === "paid" && !order.merged_into_order_id) holdGroups.set(order.user_id, [...(holdGroups.get(order.user_id) ?? []), order]);
  return <main className="min-h-screen bg-cream px-4 py-8 sm:px-8"><div className="mx-auto max-w-6xl"><header className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><p className="text-sm text-stone-500">DD SHOP / หลังบ้าน</p><h1 className="text-3xl font-bold">จัดการออเดอร์</h1></div>{role === "admin" && <form action={cleanupOldSoldProductImages}><button className="rounded-lg bg-rose-600 px-4 py-2 text-sm text-white">Auto-Cleanup รูปเกิน 30 วัน</button></form>}</header>
    {error ? <p role="alert" className="rounded-xl bg-rose-50 p-4 text-rose-700">โหลดออเดอร์ไม่สำเร็จ</p> : <>
      {((verifyingResult.count ?? 0) > 0 || (overdueResult.count ?? 0) > 0) && <aside role="alert" className="mb-5 flex gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"><span aria-hidden="true">⚠</span><div><p className="font-semibold">มีออเดอร์ค้างที่ต้องติดตาม</p><p className="text-sm">รอตรวจสลิป {verifyingResult.count ?? 0} รายการ · ค้างจัดส่งเกิน 24 ชั่วโมง {overdueResult.count ?? 0} รายการ</p></div></aside>}
      <SmartAddressParser />
      <BatchOrderSelector orders={readyResult.data ?? []} />
      <section className="mb-8"><h2 className="mb-3 text-xl font-semibold">บิลฝากรวมที่ชำระแล้ว</h2>{[...holdGroups.entries()].filter(([, group]) => group.some((order) => order.shipping_type === "hold_for_merge")).map(([userId, group]) => { const main = group.find((order) => order.shipping_type === "standard_ship"); const holds = group.filter((order) => order.shipping_type === "hold_for_merge"); const ids = main ? [main.id, ...holds.map((order) => order.id)] : holds.map((order) => order.id); return <form action={mergeHoldOrders} key={userId} className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4"><input type="hidden" name="order_ids" value={JSON.stringify(ids)} /><div><p className="font-semibold">{names.get(userId)} · {holds.length} บิลฝาก {main ? "พร้อมบิลจัดส่ง" : ""}</p><p className="text-sm text-stone-500">{group.map((order) => `${order.order_number}${order.shipping_type === "standard_ship" ? " (หลัก)" : " (ฝาก)"}`).join(" · ")}</p></div>{main && holds.length ? <button className="rounded-lg bg-primary px-4 py-2 text-sm text-white">รวมเข้าบิลจัดส่ง</button> : <span className="text-sm text-stone-500">รอบิลจัดส่งทันทีของลูกค้าคนนี้</span>}</form>; })}</section>
      <section><h2 className="mb-3 text-xl font-semibold">รายการออเดอร์</h2><div className="space-y-3">{(orders ?? []).map((order) => <article key={order.id} className="rounded-xl border bg-card p-4"><div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs text-stone-500">{order.order_number} · {new Date(order.created_at).toLocaleString("th-TH")}</p><h3 className="font-semibold">{names.get(order.user_id)} · ฿{Number(order.total_amount).toLocaleString("th-TH")}</h3><p className="text-sm text-stone-500">{order.shipping_type === "hold_for_merge" ? "ฝากรวมบิล" : "จัดส่งทันที"} · {order.payment_status} {order.merged_into_order_id ? `· รวมใน ${order.merged_into_order_id}` : ""}</p></div><Link className="h-fit rounded-lg border px-3 py-2 text-sm" href={`/admin/orders/${order.id}/label`}>พิมพ์ใบปะหน้า</Link></div>
        {order.payment_status === "paid" && order.shipping_type === "standard_ship" && !order.merged_into_order_id && <TrackingControl orderId={order.id} orderNumber={order.order_number} trackingNumber={order.tracking_number} />}</article>)}{orders?.length === 0 && <p className="rounded-xl border bg-card p-5 text-stone-500">ยังไม่มีออเดอร์</p>}</div></section>
    </>}</div></main>;
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-cream p-8 text-sm text-stone-500">กำลังโหลด...</main>}>
      <AdminOrdersContent />
    </Suspense>
  );
}
