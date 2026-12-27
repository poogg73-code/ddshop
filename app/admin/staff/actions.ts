"use server";

import { revalidatePath } from "next/cache";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { UserRole } from "@/types/database";

export async function updateStaffMember(formData: FormData) {
  const { user } = await requireAdminRole(["admin"]);
  const targetId = String(formData.get("target_id") ?? "");
  const role = String(formData.get("role") ?? "");
  const activeValue = String(formData.get("is_active") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(targetId) || targetId === user.id || !["customer", "staff"].includes(role) || !["true", "false"].includes(activeValue)) {
    throw new Error("ข้อมูลพนักงานไม่ถูกต้อง");
  }

  const admin = createAdminClient();
  const { data: target, error: lookupError } = await admin.from("profiles").select("role,is_active").eq("id", targetId).maybeSingle();
  if (lookupError || !target || !["staff", "customer"].includes(target.role)) {
    throw new Error("ไม่พบพนักงานที่แก้ไขได้");
  }
  const nextRole = role as UserRole;
  const nextActive = activeValue === "true";
  const before = { role: target.role, is_active: target.is_active };
  const after = { role: nextRole, is_active: nextActive };
  if (before.role === after.role && before.is_active === after.is_active) return;

  const { error: updateError } = await admin.from("profiles").update(after).eq("id", targetId);
  if (updateError) throw new Error("บันทึกข้อมูลพนักงานไม่สำเร็จ");
  const { error: auditError } = await admin.from("admin_audit_logs").insert({
    actor_id: user.id,
    action: "staff.profile_updated",
    target_id: targetId,
    details: { before, after },
  });
  if (auditError) throw new Error("บันทึกการเปลี่ยนแปลงแล้ว แต่เขียน audit log ไม่สำเร็จ กรุณาตรวจสอบระบบ");
  revalidatePath("/admin/staff");
}
