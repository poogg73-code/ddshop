"use server";

import { revalidatePath } from "next/cache";
import { requireAdminRole } from "@/lib/admin/auth";

function optionalUrl(value: FormDataEntryValue | null, field: string) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  let url: URL;
  try { url = new URL(raw); } catch { throw new Error(`${field}: URL ไม่ถูกต้อง`); }
  if (!(["https:", "http:"].includes(url.protocol))) throw new Error(`${field}: รองรับเฉพาะ http/https`);
  return url.toString();
}

export async function saveStoreSettings(formData: FormData) {
  const { supabase, user } = await requireAdminRole(["admin"]);
  const text = (key: string, max: number) => String(formData.get(key) ?? "").trim().slice(0, max);
  const shippingFee = Number(formData.get("shipping_fee"));
  if (!Number.isFinite(shippingFee) || shippingFee < 0 || shippingFee > 100000) throw new Error("ค่าส่งไม่ถูกต้อง");
  const settings = {
    id: true,
    brand_name: text("brand_name", 80) || "DD SHOP",
    brand_tagline: text("brand_tagline", 120),
    logo_url: optionalUrl(formData.get("logo_url"), "โลโก้"),
    hero_kicker: text("hero_kicker", 120),
    hero_title: text("hero_title", 100),
    hero_emphasis: text("hero_emphasis", 100),
    hero_subtitle: text("hero_subtitle", 300),
    hero_image_url: optionalUrl(formData.get("hero_image_url"), "ภาพ Hero"),
    location_text: text("location_text", 80),
    promise_text: text("promise_text", 150),
    hero_cta_label: text("hero_cta_label", 60) || "เลือกชมคอลเลกชัน",
    collection_title: text("collection_title", 80) || "New arrivals",
    collection_subtitle: text("collection_subtitle", 100),
    footer_tagline: text("footer_tagline", 100),
    shipping_fee: shippingFee,
    updated_at: new Date().toISOString(),
  };
  if (!settings.brand_name || !settings.hero_title || !settings.hero_emphasis) throw new Error("กรอกชื่อแบรนด์และหัวข้อ Hero ให้ครบ");
  const { error } = await supabase.from("store_settings").upsert(settings, { onConflict: "id" });
  if (error) throw new Error("บันทึกการตั้งค่าหน้าร้านไม่สำเร็จ");
  await supabase.from("admin_audit_logs").insert({ actor_id: user.id, action: "store.settings_updated", target_id: "default", details: { brand_name: settings.brand_name, hero_image_configured: !!settings.hero_image_url, logo_configured: !!settings.logo_url } });
  revalidatePath("/"); revalidatePath("/checkout"); revalidatePath("/admin/settings");
}
