import promptpay from "promptpay-qr";
import QRCode from "qrcode";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบ" }, { status: 401 });
  const body = await request.json().catch(() => null) as { orderId?: string } | null;
  if (!body?.orderId) return NextResponse.json({ error: "ไม่พบเลขออเดอร์" }, { status: 400 });
  const { data: order } = await supabase.from("orders").select("id,total_amount,payment_status,user_id").eq("id", body.orderId).eq("user_id", user.id).maybeSingle();
  if (!order || order.payment_status !== "pending") return NextResponse.json({ error: "ออเดอร์นี้ชำระไม่ได้" }, { status: 404 });
  const account = process.env.PROMPTPAY_ID;
  if (!account) return NextResponse.json({ error: "ยังไม่ได้ตั้งค่า PromptPay" }, { status: 503 });
  const payload = promptpay(account, { amount: Number(order.total_amount) });
  const dataUrl = await QRCode.toDataURL(payload, { errorCorrectionLevel: "M", margin: 2, width: 320 });
  return NextResponse.json({ qr: dataUrl, amount: Number(order.total_amount) });
  } catch {
    return NextResponse.json({ error: "สร้าง QR ชำระเงินไม่สำเร็จ กรุณาลองใหม่" }, { status: 503 });
  }
}
