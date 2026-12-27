"use client";

import { useState } from "react";
import type { ShippingAddress } from "@/types/database";

const empty: ShippingAddress = { recipient_name: "", phone: "", address_line: "", subdistrict: "", district: "", province: "", postal_code: "" };
const fieldLabels: Array<[keyof ShippingAddress, string]> = [["recipient_name", "ชื่อผู้รับ"], ["phone", "เบอร์โทร"], ["address_line", "บ้านเลขที่ / ถนน"], ["subdistrict", "ตำบล / แขวง"], ["district", "อำเภอ / เขต"], ["province", "จังหวัด"], ["postal_code", "รหัสไปรษณีย์"]];

function parseAddress(raw: string): ShippingAddress {
  const lines = raw.split(/[\n,]+/).map((line) => line.trim()).filter(Boolean);
  const text = lines.join(" ").replace(/\s+/g, " ");
  const postal = text.match(/\b\d{5}\b/)?.[0] ?? "";
  const addressText = postal ? text.replace(postal, "") : text;
  const find = (pattern: RegExp) => addressText.match(pattern)?.[1]?.trim() ?? "";
  const phone = text.match(/(?:\+66|0)[\d\s-]{8,14}/)?.[0]?.replace(/[\s-]/g, "") ?? "";
  const subdistrict = find(/(?:ตำบล|ต\.|แขวง)\s*([^\s,]+)/i);
  const district = find(/(?:อำเภอ|อ\.|เขต)\s*([^\s,]+)/i);
  const province = find(/(?:จังหวัด|จ\.)\s*([^\s,]+)/i);
  const firstLine = lines[0] ?? "";
  const recipient = firstLine.replace(/(?:\+66|0)[\d\s-]{8,14}/g, "").trim();
  const locationStart = text.search(/(?:ตำบล|ต\.|แขวง|อำเภอ|อ\.|เขต|จังหวัด|จ\.)/i);
  const prefix = locationStart > 0 ? text.slice(0, locationStart).trim() : (lines[1] ?? "");
  const addressLine = prefix.replace(recipient, "").replace(phone, "").replace(postal, "").trim();
  return { recipient_name: recipient, phone, address_line: addressLine, subdistrict, district, province, postal_code: postal };
}

export function SmartAddressParser() {
  const [raw, setRaw] = useState("");
  const [address, setAddress] = useState<ShippingAddress>(empty);
  const [notice, setNotice] = useState("");
  return <section className="mb-6 rounded-2xl border border-sky-200 bg-sky-50/70 p-5"><h2 className="text-lg font-semibold">Smart Address Parser</h2><p className="mb-3 text-sm text-stone-600">วางที่อยู่จากแชท แล้วแยกเป็นช่องแก้ไขได้</p><textarea value={raw} onChange={(event) => setRaw(event.target.value)} rows={3} placeholder="ชื่อ เบอร์โทร บ้านเลขที่ ตำบล อำเภอ จังหวัด รหัสไปรษณีย์" className="w-full rounded-xl border border-stone-300 bg-white p-3 text-sm" /><button type="button" onClick={() => { setAddress(parseAddress(raw)); setNotice("แยกข้อมูลแล้ว ตรวจสอบความถูกต้องก่อนนำไปใช้"); }} className="mt-2 rounded-lg bg-charcoal px-4 py-2 text-sm text-white">แยกที่อยู่</button>{notice && <p className="mt-2 text-xs text-sky-800">{notice}</p>}<div className="mt-4 grid gap-3 sm:grid-cols-2">{fieldLabels.map(([key, label]) => <label key={key} className="text-xs text-stone-600">{label}<input value={address[key]} onChange={(event) => setAddress({ ...address, [key]: event.target.value })} className="mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm text-charcoal" /></label>)}</div><button type="button" onClick={async () => { await navigator.clipboard.writeText(JSON.stringify(address, null, 2)); setNotice("คัดลอกข้อมูลแยกช่องแล้ว"); }} className="mt-3 rounded-lg border bg-white px-4 py-2 text-sm">คัดลอกข้อมูลแยกช่อง</button></section>;
}
