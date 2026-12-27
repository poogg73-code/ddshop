import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { PrintButton } from "./print-button";

async function ShippingLabelContent({ params }: { params: Promise<{ id: string }> }) {
  await requireAdminRole(); const { id } = await params; const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("*").eq("id", id).maybeSingle();
  if (!order) notFound();
  const { data: profile } = await admin.from("profiles").select("full_name,phone").eq("id", order.user_id).maybeSingle();
  return <main className="min-h-screen bg-cream p-6 print:min-h-0 print:bg-white print:p-0"><div className="mx-auto flex max-w-3xl justify-between print:hidden"><Link href="/admin/orders" className="rounded-lg border bg-card px-4 py-2 text-sm">← กลับรายการออเดอร์</Link><PrintButton /></div><article className="label-page mx-auto mt-6 h-[150mm] w-[100mm] border-2 border-black bg-white p-6 text-black print:mx-0 print:mt-0"><p className="text-xs">DD SHOP · ใบปะหน้าพัสดุ</p><h1 className="mt-2 border-b-2 border-black pb-3 text-lg font-bold">ผู้รับ</h1><p className="mt-5 text-2xl font-bold">{order.shipping_address?.recipient_name || profile?.full_name || "ลูกค้า DD SHOP"}</p><p className="mt-2 text-lg">{order.shipping_address?.phone || profile?.phone || ""}</p><p className="mt-3 whitespace-pre-line text-lg leading-relaxed">{order.shipping_address ? [order.shipping_address.address_line, `ต.${order.shipping_address.subdistrict} อ.${order.shipping_address.district}`, `${order.shipping_address.province} ${order.shipping_address.postal_code}`].join("\n") : "ฝากรวมบิล — กรุณาใช้ที่อยู่ของออเดอร์หลัก"}</p><div className="mt-auto border-t-2 border-black pt-3"><p className="font-bold">Order: {order.order_number}</p><p className="text-sm">Tracking: {order.tracking_number || "ยังไม่ระบุ"}</p></div></article><style>{`@media print { @page { size: 100mm 150mm; margin: 0; } body { margin: 0; } .label-page { break-inside: avoid; } }`}</style></main>;
}

export default function ShippingLabelPage({ params }: PageProps<"/admin/orders/[id]/label">) {
  return (
    <Suspense fallback={<main className="min-h-screen bg-cream p-8 text-sm text-stone-500">กำลังโหลดใบปะหน้า...</main>}>
      <ShippingLabelContent params={params} />
    </Suspense>
  );
}
