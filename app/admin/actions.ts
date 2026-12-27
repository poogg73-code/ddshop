"use server";

import { revalidatePath } from "next/cache";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function applyFlashSale(formData: FormData) {
  const { user } = await requireAdminRole();
  const productId = String(formData.get("product_id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(productId)) throw new Error("รหัสสินค้าไม่ถูกต้อง");
  const admin = createAdminClient();
  const { data: product, error: lookupError } = await admin.from("products").select("sku,title,price,status").eq("id", productId).maybeSingle();
  if (lookupError || !product || product.status !== "available") throw new Error("สินค้านี้ไม่พร้อมลดราคา");
  const salePrice = Math.max(0.01, Math.round(Number(product.price) * 0.85 * 100) / 100);
  const { data: updated, error } = await admin.from("products").update({ price: salePrice }).eq("id", productId).eq("status", "available").select("id").maybeSingle();
  if (error || !updated) throw new Error("สินค้าถูกเปลี่ยนสถานะแล้ว จึงลดราคาไม่ได้");
  await admin.from("admin_audit_logs").insert({ actor_id: user.id, action: "products.flash_sale_applied", target_id: productId, details: { sku: product.sku, title: product.title, old_price: product.price, new_price: salePrice, discount_percent: 15 } });
  revalidatePath("/admin");
  revalidatePath("/admin/products");
}
