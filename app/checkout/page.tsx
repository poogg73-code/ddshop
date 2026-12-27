"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Order, Product, ShippingAddress, ShippingType } from "@/types/database";
import { readCart, writeCart } from "@/lib/cart";
import { createClient } from "@/lib/supabase/client";
import { PUBLIC_PRODUCT_COLUMNS } from "@/lib/public-products";

type QrState = { qr: string; amount: number };
export default function CheckoutPage() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [shippingType, setShippingType] = useState<ShippingType>("standard_ship");
  const [address, setAddress] = useState<ShippingAddress>({ recipient_name: "", phone: "", address_line: "", subdistrict: "", district: "", province: "", postal_code: "" });
  const [order, setOrder] = useState<Order | null>(null);
  const [qr, setQr] = useState<QrState | null>(null);
  const [slip, setSlip] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    const supabase = createClient(); const cart = readCart();
    if (!cart.length) { router.replace("/cart"); return; }
    void (async () => {
      const [{ data: userData }, { data: profile }, { data: productRows }] = await Promise.all([
        supabase.auth.getUser(), supabase.from("profiles").select("default_address").maybeSingle(),
        supabase.from("products").select(PUBLIC_PRODUCT_COLUMNS).in("id", cart.map((line) => line.productId)).returns<Product[]>(),
      ]);
      if (!userData.user) { router.replace("/login?next=/checkout"); return; }
      if (profile?.default_address) setAddress(profile.default_address);
      const validProducts = (productRows ?? []).filter((item) => item.status === "available");
      if (validProducts.length !== (productRows ?? []).length) {
        writeCart(validProducts.map((item) => ({ productId: item.id, quantity: 1 })));
        setMessage("มีสินค้าบางรายการถูกจองหรือขายไปแล้ว ระบบได้นำออกจากตะกร้าแล้ว");
      }
      setProducts(validProducts);
    })();
  }, [router]);
  const subtotal = products.reduce((sum, item) => sum + Number(item.price), 0);
  const shippingFee = shippingType === "hold_for_merge" ? 0 : Number(process.env.NEXT_PUBLIC_SHIPPING_FEE ?? 50);
  async function createOrder(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      if (!products.length || products.length !== readCart().length) throw new Error("สินค้าในตะกร้าเปลี่ยนแปลงแล้ว กรุณากลับไปตรวจสอบ");
      if (shippingType === "standard_ship" && Object.values(address).some((value) => !value.trim())) throw new Error("กรอกที่อยู่จัดส่งให้ครบ");
      const supabase = createClient(); const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("กรุณาเข้าสู่ระบบใหม่");
      const ids = products.map((product) => product.id);
      const { error: reserveError } = await supabase.rpc("reserve_products_for_order", { p_product_ids: ids });
      if (reserveError) throw new Error("มีสินค้าในตะกร้าถูกจองหรือขายไปแล้ว กรุณาตรวจสอบตะกร้า");
      const number = `DD${Date.now().toString(36).toUpperCase()}${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
      const { data: created, error: orderError } = await supabase.from("orders").insert({ order_number: number, user_id: user.id, total_amount: subtotal + shippingFee, shipping_fee: shippingFee, shipping_type: shippingType, shipping_address: shippingType === "standard_ship" ? address : null }).select("*").single();
      if (orderError || !created) throw new Error("สร้างออเดอร์ไม่สำเร็จ");
      const { error: itemError } = await supabase.from("order_items").insert(products.map((product) => ({ order_id: created.id, product_id: product.id, price_at_purchase: product.price })));
      if (itemError) throw new Error("บันทึกรายการสินค้าไม่สำเร็จ");
      const qrResponse = await fetch("/api/payments/qr", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: created.id }) });
      const qrResult = await qrResponse.json() as QrState & { error?: string };
      if (!qrResponse.ok) throw new Error(qrResult.error ?? "สร้าง QR ไม่สำเร็จ");
      setOrder(created); setQr(qrResult); writeCart([]);
    } catch (error) { setMessage(error instanceof Error ? error.message : "สร้างออเดอร์ไม่สำเร็จ"); }
    finally { setBusy(false); }
  }
  async function uploadSlip(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!order || !slip) return;
    setBusy(true); setMessage("");
    try {
      if (slip.size > 4 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(slip.type)) throw new Error("เลือกรูป JPEG, PNG หรือ WebP ขนาดไม่เกิน 4MB");
      const supabase = createClient(); const extension = slip.type === "image/png" ? "png" : slip.type === "image/webp" ? "webp" : "jpg";
      const path = `${order.user_id}/${order.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("payment-slips").upload(path, slip, { contentType: slip.type, upsert: false });
      if (uploadError) throw new Error("อัปโหลดสลิปไม่สำเร็จ");
      const response = await fetch("/api/payments/verify-slip", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: order.id, storagePath: path }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "ตรวจสอบสลิปไม่สำเร็จ");
      setMessage("ตรวจสอบและยืนยันการชำระเงินเรียบร้อยแล้ว"); setOrder({ ...order, payment_status: "paid" });
    } catch (error) { setMessage(error instanceof Error ? error.message : "ตรวจสอบสลิปไม่สำเร็จ"); }
    finally { setBusy(false); }
  }

  return <main className="min-h-screen bg-cream px-4 py-10"><div className="mx-auto max-w-2xl"><Link href="/cart" className="text-sm text-stone-500">← กลับตะกร้า</Link><h1 className="mb-6 mt-2 text-3xl font-bold">ชำระเงิน</h1>
    {message && <p role="status" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
    {!order ? <form onSubmit={createOrder} className="space-y-5 rounded-2xl border bg-card p-5 sm:p-7"><section><h2 className="mb-3 font-semibold">วิธีจัดส่ง</h2><label className="mb-2 flex gap-3 rounded-xl border p-3"><input type="radio" checked={shippingType === "standard_ship"} onChange={() => setShippingType("standard_ship")} /> <span><b>จัดส่งทันที</b><small className="block text-stone-500">ค่าจัดส่ง ฿{shippingFee.toLocaleString("th-TH")}</small></span></label><label className="flex gap-3 rounded-xl border p-3"><input type="radio" checked={shippingType === "hold_for_merge"} onChange={() => setShippingType("hold_for_merge")} /> <span><b>ฝากรวมบิล (ค่าส่ง 0 บาท)</b><small className="block text-stone-500">รอรวมกับออเดอร์ถัดไปของคุณ</small></span></label></section>
      {shippingType === "standard_ship" && <section className="grid gap-3 sm:grid-cols-2"><h2 className="font-semibold sm:col-span-2">ที่อยู่จัดส่ง</h2>{([ ["recipient_name", "ชื่อผู้รับ"], ["phone", "เบอร์โทร"], ["address_line", "ที่อยู่"], ["subdistrict", "แขวง / ตำบล"], ["district", "เขต / อำเภอ"], ["province", "จังหวัด"], ["postal_code", "รหัสไปรษณีย์"] ] as const).map(([key, label]) => <label key={key} className="text-sm">{label}<input required value={address[key]} onChange={(e) => setAddress({ ...address, [key]: e.target.value })} className="mt-1 w-full rounded-lg border p-2.5" /></label>)}</section>}
      <div className="flex justify-between border-t pt-4"><span>ยอดรวม</span><strong>฿{(subtotal + shippingFee).toLocaleString("th-TH")}</strong></div><button disabled={busy || !products.length} className="w-full rounded-xl bg-primary py-3 font-medium text-white disabled:opacity-50">{busy ? "กำลังล็อกสินค้า..." : "ยืนยันและล็อกสินค้า 15 นาที"}</button></form> : <section className="rounded-2xl border bg-card p-6"><p className="text-sm text-stone-500">ออเดอร์ {order.order_number} · สถานะ {order.payment_status}</p><h2 className="mt-2 text-xl font-semibold">ยอดชำระ ฿{Number(order.total_amount).toLocaleString("th-TH")}</h2>{qr && (
        <div className="my-5 flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr.qr} alt="QR PromptPay สำหรับชำระเงิน" className="h-64 w-64 rounded-xl border bg-white p-2" />
          <p className="mt-2 text-sm text-stone-500">สแกน QR PromptPay เพื่อชำระยอดตรงตามบิล</p>
        </div>
      )}{order.payment_status !== "paid" ? <form onSubmit={uploadSlip} className="space-y-4"><label className="block text-sm">อัปโหลดสลิป<input required type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setSlip(e.target.files?.[0] ?? null)} className="mt-2 block w-full rounded-lg border p-3" /></label><button disabled={busy || !slip} className="w-full rounded-xl bg-primary py-3 text-white disabled:opacity-50">{busy ? "กำลังตรวจสอบ..." : "ตรวจสอบสลิปและยืนยันชำระเงิน"}</button></form> : <Link href="/" className="mt-5 block rounded-xl bg-primary p-3 text-center text-white">กลับไปหน้าร้าน</Link>}</section>}
  </div></main>;
}
