import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type EasySlipResult = { status?: number; message?: string; data?: { transRef?: string; amount?: { amount?: number } } };
export async function POST(request: Request) {
  try {
  const sessionClient = await createClient();
  const { data: { user } } = await sessionClient.auth.getUser();
  if (!user) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  const input = await request.json().catch(() => null) as { orderId?: string; storagePath?: string } | null;
  if (!input?.orderId || !input.storagePath?.startsWith(`${user.id}/${input.orderId}/`)) return NextResponse.json({ error: "ข้อมูลสลิปไม่ถูกต้อง" }, { status: 400 });
  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("id,user_id,total_amount,payment_status").eq("id", input.orderId).maybeSingle();
  if (!order || order.user_id !== user.id || !["pending", "verifying"].includes(order.payment_status)) return NextResponse.json({ error: "ออเดอร์นี้ไม่พร้อมชำระ" }, { status: 404 });
  const { data: slipBlob, error: storageError } = await admin.storage.from("payment-slips").download(input.storagePath);
  if (storageError || !slipBlob || slipBlob.size > 4 * 1024 * 1024) return NextResponse.json({ error: "ไม่พบไฟล์สลิปหรือไฟล์ใหญ่เกินกำหนด" }, { status: 400 });
  const apiKey = process.env.EASYSLIP_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "ยังไม่ได้ตั้งค่า Slip Verification API" }, { status: 503 });
  const form = new FormData();
  const type = slipBlob.type === "image/png" ? "image/png" : slipBlob.type === "image/webp" ? "image/webp" : "image/jpeg";
  form.set("file", new File([slipBlob], "slip", { type })); form.set("checkDuplicate", "true");
  let verification: EasySlipResult;
  try {
    const response = await fetch("https://api.easyslip.com/v1/verify", { method: "POST", headers: { Authorization: `Bearer ${apiKey}` }, body: form, signal: AbortSignal.timeout(20000), cache: "no-store" });
    verification = await response.json() as EasySlipResult;
    if (!response.ok || verification.status !== 200 || !verification.data?.transRef) return NextResponse.json({ error: "ตรวจสอบสลิปไม่ผ่าน กรุณาตรวจสอบรูปและลองอีกครั้ง" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "ระบบตรวจสลิปไม่พร้อมใช้งานชั่วคราว" }, { status: 502 });
  }
  const paidAmount = Number(verification.data.amount?.amount);
  if (!Number.isFinite(paidAmount) || Math.round(paidAmount * 100) !== Math.round(Number(order.total_amount) * 100)) {
    return NextResponse.json({ error: "ยอดเงินในสลิปไม่ตรงกับยอดออเดอร์" }, { status: 400 });
  }
  const { error: settleError } = await admin.rpc("complete_paid_order", { p_order_id: order.id, p_slip_url: input.storagePath, p_slip_ref: verification.data.transRef });
  if (settleError) {
    const duplicate = settleError.code === "23505";
    return NextResponse.json({ error: duplicate ? "สลิปนี้ถูกใช้ไปแล้ว" : "ยืนยันออเดอร์ไม่สำเร็จ สินค้าถูกเก็บไว้ตามเวลาจองเดิม" }, { status: duplicate ? 409 : 409 });
  }
  return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "ระบบยืนยันการชำระเงินไม่พร้อมใช้งานชั่วคราว" }, { status: 503 });
  }
}
