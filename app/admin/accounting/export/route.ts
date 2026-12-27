import { requireAdminRole } from "@/lib/admin/auth";
import type { BusinessExpense, FinanceSettings, Order } from "@/types/database";

function csvCell(value: string | number) {
  let text = String(value);
  if (typeof value === "string" && /^[\s]*[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
function csv(rows: Array<Array<string | number>>) { return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}`; }
function amount(value: number) { return Number(value || 0).toFixed(2); }
const expenseAccounts: Record<BusinessExpense["category"], [string, string]> = {
  inventory: ["1200", "สินค้าคงเหลือ"], shipping: ["5200", "ค่าขนส่ง"], packaging: ["5210", "บรรจุภัณฑ์"],
  platform_fee: ["5220", "ค่าธรรมเนียมแพลตฟอร์ม"], marketing: ["5300", "ค่าโฆษณาและการตลาด"], rent: ["5400", "ค่าเช่า"],
  utilities: ["5410", "ค่าสาธารณูปโภค"], professional_fee: ["5500", "ค่าวิชาชีพ"], equipment: ["1600", "อุปกรณ์"], other: ["5990", "ค่าใช้จ่ายอื่น"],
};

export async function GET(request: Request) {
  const { supabase } = await requireAdminRole(["admin"]);
  const url = new URL(request.url); const from = url.searchParams.get("from") ?? ""; const to = url.searchParams.get("to") ?? ""; const kind = url.searchParams.get("kind") === "tax" ? "tax" : "journal";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from >= to || new Date(to).getTime() - new Date(from).getTime() > 367 * 86400000) return new Response("Invalid date range", { status: 400 });
  const [{ data: orderRows }, { data: expenseRows }, { data: financeRow }] = await Promise.all([
    supabase.from("orders").select("id,order_number,user_id,total_amount,shipping_fee,shipping_type,merged_into_order_id,shipping_address,payment_status,slip_url,slip_ref,fulfillment_status,tracking_number,processed_by,created_at,paid_at").eq("payment_status", "paid").gte("paid_at", `${from}T00:00:00.000Z`).lt("paid_at", `${to}T00:00:00.000Z`).order("paid_at", { ascending: true }).limit(5000),
    supabase.from("business_expenses").select("*").gte("expense_date", from).lt("expense_date", to).order("expense_date", { ascending: true }).limit(5000),
    supabase.from("finance_settings").select("*").eq("id", true).maybeSingle(),
  ]);
  const orders = (orderRows ?? []) as Order[]; const expenses = (expenseRows ?? []) as BusinessExpense[]; const finance = financeRow as FinanceSettings | null;
  let rows: Array<Array<string | number>>;
  if (kind === "tax") {
    rows = [["กิจการ", finance?.business_name ?? "DD SHOP"], ["เลขประจำตัวผู้เสียภาษี", finance?.tax_id ?? ""], ["ช่วง", `${from} ถึงก่อน ${to}`], [], ["วันที่ตามระบบ","ประเภทเอกสาร","เลขที่เอกสาร","คู่ค้า/อ้างอิง","ยอดรวม/ฐานตามระบบ (THB)","VAT ซื้อ/ประมาณการ VAT ขาย (THB)","เครดิตภาษีซื้อได้หรือไม่","ภาษีหัก ณ ที่จ่าย (THB)","หมายเหตุ"]];
    for (const order of orders) {
      const gross = Number(order.total_amount); const eligible = !finance?.vat_effective_from || (order.paid_at ?? "").slice(0,10) >= finance.vat_effective_from;
      const vat = finance?.vat_registered && finance.prices_include_vat && eligible ? gross * Number(finance.vat_rate) / (100 + Number(finance.vat_rate)) : "";
      rows.push([order.paid_at ?? "", "ขาย/รับชำระ", order.order_number, "ออเดอร์ DD SHOP", amount(gross), vat === "" ? "" : amount(Number(vat)), "", "", vat === "" ? "ตรวจใบกำกับและการจัดเก็บภาษีจริง" : "ประมาณการจากยอดรวมตามตั้งค่า VAT"]);
    }
    for (const expense of expenses) rows.push([expense.expense_date,"ซื้อ/รายจ่าย",expense.tax_invoice_number || expense.document_number || "",expense.payee || expense.description,amount(expense.amount_before_tax),amount(expense.input_vat),expense.input_vat_claimable?"ตรวจแล้ว/ทำเครื่องหมาย":"ไม่ระบุเครดิต",amount(expense.withholding_tax),expense.notes || ""]);
  } else {
    rows = [["กิจการ", finance?.business_name ?? "DD SHOP"], ["เลขประจำตัวผู้เสียภาษี", finance?.tax_id ?? ""], ["ช่วง", `${from} ถึงก่อน ${to}`], ["เกณฑ์วันที่", "เงินสดตาม paid_at / วันที่จ่ายรายจ่าย"], [], ["วันที่","เลขที่เอกสาร","เลขที่อ้างอิง","รหัสบัญชี","ชื่อบัญชี","คำอธิบาย","เดบิต (THB)","เครดิต (THB)","หมายเหตุ"]];
    for (const order of orders) {
      const total = Number(order.total_amount); const shipping = Number(order.shipping_fee); const day = order.paid_at ?? "";
      rows.push([day,order.order_number,order.slip_ref ?? "","1110","เงินฝากธนาคาร/เงินรับ","รับชำระตามออเดอร์",amount(total),"",""]);
      rows.push([day,order.order_number,order.slip_ref ?? "","4100","รายได้จากการขายสินค้า","ยอดขายสินค้า", "", amount(Math.max(0,total-shipping)), "ยอดรวมจากระบบ; ตรวจใบกำกับภาษี"]);
      if (shipping > 0) rows.push([day,order.order_number,order.slip_ref ?? "","4110","รายได้ค่าจัดส่ง","ค่าจัดส่งที่เรียกเก็บ", "",amount(shipping),""]);
    }
    for (const expense of expenses) {
      const [code, account] = expenseAccounts[expense.category]; const base = Number(expense.amount_before_tax); const vat = Number(expense.input_vat); const withholding = Number(expense.withholding_tax); const total = base + vat;
      rows.push([expense.expense_date,expense.document_number ?? "",expense.tax_invoice_number ?? "",code,account,expense.description,amount(base + (expense.input_vat_claimable ? 0 : vat)),"",expense.payee ?? ""]);
      if (expense.input_vat_claimable && vat > 0) rows.push([expense.expense_date,expense.document_number ?? "",expense.tax_invoice_number ?? "","1170","ภาษีซื้อรอตรวจสอบ",expense.description,amount(vat),"","ตรวจใบกำกับภาษีก่อนใช้เครดิต"]);
      if (total > withholding) rows.push([expense.expense_date,expense.document_number ?? "",expense.tax_invoice_number ?? "","1110","เงินฝากธนาคาร/เงินสด",`จ่าย ${expense.description}`,"",amount(total-withholding),expense.payment_method]);
      if (withholding > 0) rows.push([expense.expense_date,expense.document_number ?? "",expense.tax_invoice_number ?? "","2130","ภาษีหัก ณ ที่จ่ายค้างนำส่ง",expense.description,"",amount(withholding),"ตรวจประเภทเงินได้/อัตราก่อนนำส่ง"]);
    }
  }
  const body = csv(rows); const file = `dd-shop-${kind}-${from}-${to}.csv`;
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "private, no-store" } });
}
