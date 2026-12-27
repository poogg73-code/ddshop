"use server";

import { revalidatePath } from "next/cache";
import { DeleteObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function mergeHoldOrders(formData: FormData) {
  const { user } = await requireAdminRole(); const raw = String(formData.get("order_ids") ?? "[]");
  let ids: unknown;
  try { ids = JSON.parse(raw); } catch { throw new Error("รายการออเดอร์ไม่ถูกต้อง"); }
  if (!Array.isArray(ids) || ids.length < 2 || ids.some((id) => typeof id !== "string")) throw new Error("ต้องเลือกออเดอร์ฝากรวมอย่างน้อย 2 รายการ");
  const admin = createAdminClient();
  const { data: rows, error } = await admin.from("orders").select("id,user_id,shipping_type,payment_status,merged_into_order_id").in("id", ids);
  if (error || !rows || rows.length !== ids.length || new Set(rows.map((row) => row.user_id)).size !== 1 || rows.some((row) => row.payment_status !== "paid" || row.merged_into_order_id)) throw new Error("รวมได้เฉพาะบิลที่ชำระแล้วของลูกค้าคนเดียวกัน");
  const [primary, ...children] = rows;
  if (primary.shipping_type !== "standard_ship" || children.some((row) => row.shipping_type !== "hold_for_merge")) throw new Error("เลือกบิลจัดส่งทันทีเป็นบิลหลัก และเลือกบิลฝากรวมเป็นบิลย่อย");
  const { error: mergeError } = await admin.from("orders").update({ merged_into_order_id: primary.id }).in("id", children.map((row) => row.id));
  if (mergeError) throw new Error("รวมบิลไม่สำเร็จ");
  await admin.from("admin_audit_logs").insert({ actor_id: user.id, action: "orders.hold_orders_merged", target_id: primary.id, details: { merged_order_ids: children.map((row) => row.id) } });
  revalidatePath("/admin/orders");
}

export async function saveTracking(formData: FormData) {
  const { user } = await requireAdminRole(); const orderId = String(formData.get("order_id") ?? ""); const tracking = String(formData.get("tracking_number") ?? "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(orderId) || tracking.length > 100) throw new Error("ข้อมูล tracking ไม่ถูกต้อง");
  const admin = createAdminClient();
  const { data: before } = await admin.from("orders").select("tracking_number,fulfillment_status,shipping_type,merged_into_order_id,payment_status").eq("id", orderId).maybeSingle();
  if (!before || before.shipping_type !== "standard_ship" || before.merged_into_order_id || before.payment_status !== "paid") throw new Error("ออเดอร์นี้ยังไม่พร้อมบันทึก Tracking");
  const { error } = await admin.from("orders").update({ tracking_number: tracking || null, fulfillment_status: tracking ? "shipped" : "packed", processed_by: user.id }).eq("id", orderId);
  if (error) throw new Error("บันทึกเลข Tracking ไม่สำเร็จ");
  await admin.from("admin_audit_logs").insert({ actor_id: user.id, action: "orders.tracking_updated", target_id: orderId, details: { previous: before.tracking_number, tracking_number: tracking || null } });
  revalidatePath("/admin/orders");
}

export async function cleanupOldSoldProductImages() {
  const { user } = await requireAdminRole(["admin"]); const admin = createAdminClient();
  const config = { accountId: process.env.R2_ACCOUNT_ID, accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY, bucket: process.env.R2_BUCKET_NAME, publicUrl: (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL)?.replace(/\/$/, "") };
  if (!config.accountId || !config.accessKeyId || !config.secretAccessKey || !config.bucket || !config.publicUrl) throw new Error("ยังไม่ได้ตั้งค่า Cloudflare R2");
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data: oldPaidOrders, error } = await admin.from("orders").select("id").eq("payment_status", "paid").lt("created_at", cutoff);
  if (error) throw new Error("ค้นหาออเดอร์เก่าไม่สำเร็จ");
  if (!oldPaidOrders?.length) return;
  const { data: items } = await admin.from("order_items").select("product_id").in("order_id", oldPaidOrders.map((order) => order.id));
  const ids = [...new Set((items ?? []).map((item) => item.product_id))];
  if (!ids.length) return;
  const { data: products, error: productsError } = await admin.from("products").select("id,images").eq("status", "sold").in("id", ids);
  if (productsError) throw new Error("โหลดรูปสินค้าเก่าไม่สำเร็จ");
  const r2 = new S3Client({ region: "auto", endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`, credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey } });
  let removed = 0;
  for (const product of products ?? []) {
    const [cover, ...details] = product.images;
    if (!details.length) continue;
    for (const image of details) {
      if (!image.startsWith(`${config.publicUrl}/`)) throw new Error("พบรูปที่ไม่ได้อยู่ใน R2; ยกเลิกเพื่อป้องกันการลบผิดที่");
      const key = decodeURIComponent(image.slice(config.publicUrl.length + 1));
      await r2.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key })); removed++;
    }
    const { error: updateError } = await admin.from("products").update({ images: cover ? [cover] : [] }).eq("id", product.id);
    if (updateError) throw new Error("ลบไฟล์แล้วแต่ปรับข้อมูลรูปสินค้าไม่สำเร็จ");
  }
  await admin.from("admin_audit_logs").insert({ actor_id: user.id, action: "products.old_sold_detail_images_cleaned", target_id: null, details: { removed_images: removed, cutoff } });
  revalidatePath("/admin/orders"); revalidatePath("/admin/products");
}
