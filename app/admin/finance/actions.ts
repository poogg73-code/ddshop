"use server";

import { revalidatePath } from "next/cache";
import { requireAdminRole } from "@/lib/admin/auth";

export async function saveFinanceSettings(formData: FormData) {
  const { supabase, user } = await requireAdminRole(["admin"]);
  const businessName = String(formData.get("business_name") ?? "").trim().slice(0, 160);
  const taxId = String(formData.get("tax_id") ?? "").replace(/[\s-]/g, "").slice(0, 30);
  const businessType = String(formData.get("business_type") ?? "individual");
  const fiscalMonth = Number(formData.get("fiscal_year_start_month"));
  const vatRate = Number(formData.get("vat_rate"));
  const vatDate = String(formData.get("vat_effective_from") ?? "").trim();
  if (!businessName || !["individual", "company", "partnership"].includes(businessType) || !Number.isInteger(fiscalMonth) || fiscalMonth < 1 || fiscalMonth > 12 || !Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100 || (vatDate && !/^\d{4}-\d{2}-\d{2}$/.test(vatDate))) throw new Error("ตรวจสอบช่องข้อมูลการเงินอีกครั้ง");
  const { error } = await supabase.from("finance_settings").upsert({ id: true, business_name: businessName, tax_id: taxId || null, business_type: businessType as "individual" | "company" | "partnership", fiscal_year_start_month: fiscalMonth, vat_registered: formData.get("vat_registered") === "on", vat_rate: vatRate, prices_include_vat: formData.get("prices_include_vat") === "on", vat_effective_from: vatDate || null, accounting_basis: "cash", updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "id" });
  if (error) throw new Error("บันทึกการตั้งค่าการเงินไม่สำเร็จ");
  await supabase.from("admin_audit_logs").insert({ actor_id: user.id, action: "finance.settings_updated", target_id: "default", details: { business_name: businessName, vat_registered: formData.get("vat_registered") === "on", vat_rate: vatRate } });
  revalidatePath("/admin/finance"); revalidatePath("/admin/accounting"); revalidatePath("/admin/tax");
}

export async function recordBusinessExpense(formData: FormData) {
  const { supabase, user } = await requireAdminRole(["admin"]);
  const expenseDate = String(formData.get("expense_date") ?? "");
  const category = String(formData.get("category") ?? "other");
  const description = String(formData.get("description") ?? "").trim().slice(0, 500);
  const amount = Number(formData.get("amount_before_tax"));
  const inputVat = Number(formData.get("input_vat"));
  const wht = Number(formData.get("withholding_tax"));
  const method = String(formData.get("payment_method") ?? "bank_transfer");
  const categories = ["inventory","shipping","packaging","platform_fee","marketing","rent","utilities","professional_fee","equipment","other"];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expenseDate) || !categories.includes(category) || description.length < 2 || ![amount,inputVat,wht].every((v) => Number.isFinite(v) && v >= 0) || wht > amount + inputVat || !["cash","bank_transfer","card","promptpay","other"].includes(method)) throw new Error("ข้อมูลรายจ่ายไม่ถูกต้อง");
  const { error } = await supabase.from("business_expenses").insert({ expense_date: expenseDate, category: category as never, description, payee: String(formData.get("payee") ?? "").trim().slice(0, 160) || null, document_number: String(formData.get("document_number") ?? "").trim().slice(0, 100) || null, tax_invoice_number: String(formData.get("tax_invoice_number") ?? "").trim().slice(0, 100) || null, amount_before_tax: amount, input_vat: inputVat, input_vat_claimable: formData.get("input_vat_claimable") === "on", withholding_tax: wht, payment_method: method as never, notes: String(formData.get("notes") ?? "").trim().slice(0, 500) || null, created_by: user.id });
  if (error) throw new Error("บันทึกรายจ่ายไม่สำเร็จ");
  await supabase.from("admin_audit_logs").insert({ actor_id: user.id, action: "accounting.expense_created", target_id: expenseDate, details: { category, amount_before_tax: amount, input_vat: inputVat, withholding_tax: wht } });
  revalidatePath("/admin/accounting"); revalidatePath("/admin/tax");
}
