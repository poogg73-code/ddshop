"use server";

import { revalidatePath } from "next/cache";
import { requireAdminRole } from "@/lib/admin/auth";

function boundedInt(value: FormDataEntryValue | null, min: number, max: number, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

function folderName(value: FormDataEntryValue | null, fallback: string) {
  const name = String(value ?? "").trim();
  return /^[A-Za-z0-9._-]{1,48}$/.test(name) ? name : fallback;
}

export async function saveOpenbotSettings(formData: FormData) {
  const { supabase, user } = await requireAdminRole(["admin"]);
  const minImages = boundedInt(formData.get("min_images"), 1, 8, 2);
  const maxImages = boundedInt(formData.get("max_images"), 1, 8, 8);
  if (minImages > maxImages) throw new Error("จำนวนรูปขั้นต่ำต้องไม่เกินจำนวนรูปสูงสุด");
  const time = String(formData.get("schedule_local") ?? "08:30");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("เวลาเริ่มงานไม่ถูกต้อง");
  const settings = {
    id: true,
    enabled: formData.get("enabled") === "on",
    min_images: minImages,
    max_images: maxImages,
    require_price_source: formData.get("require_price_source") === "on",
    watch_folder: folderName(formData.get("watch_folder"), "01_INBOX"),
    review_folder: folderName(formData.get("review_folder"), "03_NEEDS_REVIEW"),
    completed_folder: folderName(formData.get("completed_folder"), "02_DRAFT_CREATED"),
    schedule_local: time,
    timezone: "Asia/Bangkok",
    updated_by: user.id,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("openbot_settings").upsert(settings, { onConflict: "id" });
  if (error) throw new Error("บันทึกการตั้งค่า OpenBot ไม่สำเร็จ");
  await supabase.from("admin_audit_logs").insert({ actor_id: user.id, action: "openbot.settings_updated", target_id: "default", details: { enabled: settings.enabled, min_images: minImages, max_images: maxImages } });
  revalidatePath("/admin/settings/openbot");
}
