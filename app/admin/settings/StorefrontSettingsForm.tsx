"use client";

import { useState } from "react";
import { ImagePlus, LoaderCircle, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { StoreSettings } from "@/types/database";
import { saveStoreSettings } from "./actions";

const defaults: StoreSettings = { id: true, brand_name: "DD SHOP", brand_tagline: "Curated wardrobe", logo_url: null, hero_kicker: "CURATED 1-OF-1 VINTAGE & BOUTIQUE", hero_title: "A little piece", hero_emphasis: "of you.", hero_subtitle: "คัดสรรเสื้อผ้าชิ้นพิเศษจากเกาหลีและญี่ปุ่น ให้ทุกวันเป็นวันที่แต่งตัวในแบบของคุณ", hero_image_url: null, location_text: "BANGKOK · THAILAND", promise_text: "คัดเกรดพรีเมียม · ซักอบไอน้ำ · ส่งไวทั่วไทย", hero_cta_label: "เลือกชมคอลเลกชัน", collection_title: "New arrivals", collection_subtitle: "คอลเลกชันล่าสุด", footer_tagline: "DRESS LIKE YOURSELF", shipping_fee: 50, updated_at: "" };
type ImageField = "logo_url" | "hero_image_url";

export default function StorefrontSettingsForm({ settings }: { settings: StoreSettings | null }) {
  const initial = settings ?? defaults;
  const [logo, setLogo] = useState(initial.logo_url ?? "");
  const [hero, setHero] = useState(initial.hero_image_url ?? "");
  const [uploading, setUploading] = useState<ImageField | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function upload(field: ImageField, file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/avif"].includes(file.type) || file.size > 8 * 1024 * 1024) { setMessage("เลือกรูป JPEG, PNG, WebP หรือ AVIF ขนาดไม่เกิน 8 MB"); return; }
    setUploading(field); setMessage("");
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("หมดเวลาเข้าสู่ระบบ กรุณาเข้าระบบใหม่");
      const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "webp";
      const path = `${user.id}/${field.replace("_url", "")}-${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from("store-assets").upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw new Error("อัปโหลดไม่สำเร็จ ตรวจสอบ bucket store-assets และสิทธิ์ใน migration");
      const { data } = supabase.storage.from("store-assets").getPublicUrl(path);
      if (field === "logo_url") setLogo(data.publicUrl); else setHero(data.publicUrl);
      setMessage("อัปโหลดรูปแล้ว กดบันทึกเพื่อเผยแพร่");
    } catch (error) { setMessage(error instanceof Error ? error.message : "อัปโหลดไม่สำเร็จ"); }
    finally { setUploading(null); }
  }

  async function save(formData: FormData) {
    setBusy(true); setMessage("");
    try { formData.set("logo_url", logo); formData.set("hero_image_url", hero); await saveStoreSettings(formData); setMessage("บันทึกการตั้งค่าหน้าร้านแล้ว"); }
    catch (error) { setMessage(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ"); }
    finally { setBusy(false); }
  }

  const input = "mt-1.5 min-h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-stone-500";
  const textField = (name: keyof StoreSettings, label: string, value: string, maxLength: number, multiline = false) => <label key={name} className="block text-xs text-stone-600">{label}{multiline ? <textarea name={name} defaultValue={value} maxLength={maxLength} rows={3} className={`${input} py-3`} /> : <input name={name} defaultValue={value} maxLength={maxLength} className={input} />}</label>;

  return <form action={save} className="space-y-5"><section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"><div className="mb-5"><h2 className="text-lg font-semibold">แบรนด์และ Header</h2><p className="text-xs text-stone-500">ชื่อที่แสดงบนเว็บไซต์และโลโก้หลัก</p></div><div className="grid gap-4 sm:grid-cols-2">{textField("brand_name", "ชื่อร้าน", initial.brand_name, 80)}{textField("brand_tagline", "ข้อความกำกับแบรนด์", initial.brand_tagline, 120)}<label className="text-xs text-stone-600 sm:col-span-2">URL โลโก้<input value={logo} onChange={(e) => setLogo(e.target.value)} className={input} placeholder="https://..." /></label><label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-xs text-stone-600 hover:bg-cream sm:col-span-2"><ImagePlus className="h-4 w-4" />{uploading === "logo_url" ? "กำลังอัปโหลด..." : "อัปโหลดโลโก้ (ภาพไม่เกิน 8 MB)"}<input type="file" accept="image/*" className="hidden" onChange={(e) => void upload("logo_url", e.target.files?.[0])} /></label>{logo && <img src={logo} alt="ตัวอย่างโลโก้" className="h-20 w-20 rounded-xl border bg-white object-contain sm:col-span-2" />}</div></section>
    <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"><div className="mb-5"><h2 className="text-lg font-semibold">Hero และข้อความต้อนรับ</h2><p className="text-xs text-stone-500">ตัวอย่างด้านบนหน้าแรก ใช้รูปแนวนอนความละเอียดสูง</p></div><div className="grid gap-4 sm:grid-cols-2">{textField("hero_kicker", "ป้ายกำกับเล็ก", initial.hero_kicker, 120)}{textField("location_text", "ตำแหน่ง / ประเทศ", initial.location_text, 80)}{textField("hero_title", "หัวข้อบรรทัดแรก", initial.hero_title, 100)}{textField("hero_emphasis", "หัวข้อบรรทัดเน้น", initial.hero_emphasis, 100)}{textField("hero_subtitle", "คำอธิบาย Hero", initial.hero_subtitle, 300, true)}{textField("promise_text", "ข้อความจุดเด่น / การจัดส่ง", initial.promise_text, 150, true)}{textField("hero_cta_label", "ข้อความปุ่ม Hero", initial.hero_cta_label, 60)}<label className="text-xs text-stone-600 sm:col-span-2">URL ภาพ Hero<input value={hero} onChange={(e) => setHero(e.target.value)} className={input} placeholder="https://..." /></label><label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-xs text-stone-600 hover:bg-cream sm:col-span-2"><ImagePlus className="h-4 w-4" />{uploading === "hero_image_url" ? "กำลังอัปโหลด..." : "อัปโหลดภาพ Hero (ภาพไม่เกิน 8 MB)"}<input type="file" accept="image/*" className="hidden" onChange={(e) => void upload("hero_image_url", e.target.files?.[0])} /></label>{hero && <img src={hero} alt="ตัวอย่างภาพ Hero" className="max-h-56 w-full rounded-xl border object-cover sm:col-span-2" />}</div></section>
    <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"><h2 className="mb-4 text-lg font-semibold">คอลเลกชันและ Footer</h2><div className="grid gap-4 sm:grid-cols-2">{textField("collection_title", "หัวข้อคอลเลกชัน", initial.collection_title, 80)}{textField("collection_subtitle", "คำแปล/คำอธิบายคอลเลกชัน", initial.collection_subtitle, 100)}{textField("footer_tagline", "ข้อความปิดท้ายร้าน", initial.footer_tagline, 100)}</div></section>
    <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"><h2 className="mb-1 text-lg font-semibold">การจัดส่งหน้าร้าน</h2><p className="mb-4 text-xs text-stone-500">ค่าส่งนี้ใช้คำนวณยอดชำระใน Checkout; ฝากรวมบิลยังเป็น 0 บาท</p><label className="block max-w-xs text-xs text-stone-600">ค่าจัดส่งทันที (บาท)<input name="shipping_fee" type="number" min="0" max="100000" step="0.01" defaultValue={initial.shipping_fee} className={input} /></label></section>
    {message && <p role="status" className="rounded-xl border border-stone-200 bg-white p-3 text-sm">{message}</p>}<button disabled={busy || !!uploading} className="inline-flex h-11 items-center gap-2 rounded-full bg-charcoal px-5 text-sm font-medium text-white disabled:opacity-50"><Save className="h-4 w-4" />{busy ? <><LoaderCircle className="h-4 w-4 animate-spin" />กำลังบันทึก</> : "บันทึกการตั้งค่า"}</button>
  </form>;
}
