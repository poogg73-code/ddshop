"use client";

import { useState } from "react";

export function BatchOrderSelector({ orders }: { orders: Array<{ id: string; order_number: string }> }) {
  const [selected, setSelected] = useState<string[]>([]);
  function toggle(id: string) { setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]); }
  return <section className="mb-6 rounded-2xl border bg-white p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">เลือกออเดอร์พร้อมจัดส่งเพื่อพิมพ์เป็นชุด</h2><p className="text-xs text-stone-500">เลือกได้สูงสุด 50 รายการ</p></div><button type="button" disabled={!selected.length} onClick={() => window.location.assign(`/admin/orders/print-batch?ids=${encodeURIComponent(selected.slice(0, 50).join(","))}`)} className="rounded-xl bg-charcoal px-4 py-2.5 text-sm text-white disabled:opacity-40">พิมพ์ใบปะหน้า ({selected.length})</button></div><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{orders.map((order) => <label key={order.id} className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm"><input type="checkbox" checked={selected.includes(order.id)} onChange={() => toggle(order.id)} disabled={!selected.includes(order.id) && selected.length >= 50} />{order.order_number}</label>)}{orders.length === 0 && <p className="text-sm text-stone-500">ไม่มีออเดอร์พร้อมจัดส่ง</p>}</div></section>;
}
