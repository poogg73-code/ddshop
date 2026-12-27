import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PrintBatchButton } from "./PrintBatchButton";

export default async function BatchLabelsPage({ searchParams }: PageProps<"/admin/orders/print-batch">) {
  await requireAdminRole();
  const params = await searchParams;
  const ids = typeof params.ids === "string" ? [...new Set(params.ids.split(","))].slice(0, 50) : [];
  if (!ids.length || ids.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) notFound();
  const admin = createAdminClient();
  const { data: orders } = await admin.from("orders").select("*").in("id", ids).eq("payment_status", "paid").eq("fulfillment_status", "unfulfilled").eq("shipping_type", "standard_ship").is("merged_into_order_id", null);
  if (!orders?.length) notFound();
  const userIds = [...new Set(orders.map((order) => order.user_id))];
  const { data: profiles } = await admin.from("profiles").select("id,full_name,phone").in("id", userIds);
  const profileMap = new Map((profiles ?? []).map((profile) => [profile.id, profile]));

  return <main className="min-h-screen bg-cream p-5 print:bg-white print:p-0"><header className="mx-auto mb-5 flex max-w-4xl items-center justify-between print:hidden"><Link href="/admin/orders" className="rounded-lg border bg-white px-4 py-2 text-sm">← กลับออเดอร์</Link><PrintBatchButton /></header><div className="batch-labels mx-auto flex max-w-4xl flex-col gap-4 print:block">{orders.map((order) => { const profile = profileMap.get(order.user_id); const address = order.shipping_address; return <article key={order.id} className="label-page flex h-[150mm] w-[100mm] flex-col border-2 border-black bg-white p-6 text-black"><p className="text-xs">DD SHOP · ใบปะหน้าพัสดุ</p><h1 className="mt-2 border-b-2 border-black pb-3 text-lg font-bold">ผู้รับ</h1><p className="mt-5 text-2xl font-bold">{address?.recipient_name || profile?.full_name || "ลูกค้า DD SHOP"}</p><p className="mt-2 text-lg">{address?.phone || profile?.phone || ""}</p><p className="mt-3 whitespace-pre-line text-lg leading-relaxed">{address ? [address.address_line, `ต.${address.subdistrict} อ.${address.district}`, `${address.province} ${address.postal_code}`].join("\n") : "ฝากรวมบิล — ตรวจสอบที่อยู่บิลหลัก"}</p><div className="mt-auto border-t-2 border-black pt-3"><p className="font-bold">Order: {order.order_number}</p><p className="text-sm">Tracking: {order.tracking_number || "ยังไม่ระบุ"}</p></div></article>; })}</div><style>{`@media print { @page { size: 100mm 150mm; margin: 0; } body { margin: 0; } .label-page:not(:last-child) { break-after: page; } }`}</style></main>;
}
