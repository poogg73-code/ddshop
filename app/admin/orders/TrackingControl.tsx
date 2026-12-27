"use client";

import { useState } from "react";
import { saveTracking } from "./actions";

export function TrackingControl({ orderId, orderNumber, trackingNumber }: { orderId: string; orderNumber: string; trackingNumber: string | null }) {
  const [tracking, setTracking] = useState(trackingNumber ?? "");
  const [copied, setCopied] = useState(false);
  async function copyNotice() {
    const url = `https://t.17track.net/en#nums=${encodeURIComponent(tracking.trim())}`;
    await navigator.clipboard.writeText(`ออเดอร์ ${orderNumber} จัดส่งแล้วค่ะ 📦\nเลขพัสดุ: ${tracking.trim()}\nตรวจสอบสถานะ: ${url}`);
    setCopied(true); setTimeout(() => setCopied(false), 1600);
  }
  return <div className="mt-4 flex flex-wrap gap-2"><form action={saveTracking} className="flex min-w-0 flex-1 gap-2"><input type="hidden" name="order_id" value={orderId} /><input name="tracking_number" value={tracking} onChange={(event) => setTracking(event.target.value)} placeholder="เลข Tracking" maxLength={100} className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm" /><button className="rounded-lg bg-primary px-4 py-2 text-sm text-white">บันทึก Tracking</button></form><button type="button" disabled={!tracking.trim()} onClick={copyNotice} className="rounded-lg border bg-white px-3 py-2 text-sm disabled:opacity-50">{copied ? "คัดลอกแล้ว ✓" : "คัดลอกแจ้งลูกค้า"}</button></div>;
}
