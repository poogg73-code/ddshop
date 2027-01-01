"use client";

import { useState } from "react";
import type { Database, Product, ProductCategory, ProductSizeLabel, ProductStyle } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { STATUS_META } from "@/lib/product-labels";

type Draft = {
  id?: string; sku: string; title: string; description: string; style: ProductStyle;
  category: ProductCategory; size_label: ProductSizeLabel; chest_inch: string;
  waist_inch: string; length_inch: string; condition_badge: string; price: string;
  images: string[]; status: Product["status"]; source_ingestion_key: string | null; draft_review_notes: string[];
};
const blank: Draft = { sku: "", title: "", description: "", style: "korean", category: "dress", size_label: "F", chest_inch: "", waist_inch: "", length_inch: "", condition_badge: "", price: "", images: [], status: "available", source_ingestion_key: null, draft_review_notes: [] };
const styles: ProductStyle[] = ["korean", "japanese", "chinese"];
const categories: ProductCategory[] = ["dress", "top", "skirt", "pants", "outerwear"];
const sizes: ProductSizeLabel[] = ["F", "S", "M", "L", "XL"];
const styleCodes: Record<ProductStyle, string> = { korean: "KR", japanese: "JP", chinese: "CN" };
const categoryCodes: Record<ProductCategory, string> = { dress: "DRS", top: "TOP", skirt: "SKT", pants: "PNT", outerwear: "OWT" };
const sizePresets: Array<{ label: string; size: ProductSizeLabel; chest: number; waist: number; length: number }> = [
  { label: "S", size: "S", chest: 34, waist: 26, length: 24 },
  { label: "M", size: "M", chest: 36, waist: 28, length: 25 },
  { label: "L", size: "L", chest: 38, waist: 30, length: 26 },
  { label: "Oversize", size: "XL", chest: 42, waist: 38, length: 28 },
];
function nextSku(style: ProductStyle, category: ProductCategory, products: Product[], currentSku = "") {
  const prefix = `${styleCodes[style]}-${categoryCodes[category]}-`;
  const matching = products.map((product) => product.sku).concat(currentSku);
  const max = matching.reduce((highest, sku) => {
    const match = sku.match(new RegExp(`^${prefix}(\\d+)$`));
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

export async function imageToWebp(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  try {
    const ratio = Math.min(1, 1080 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("เบราว์เซอร์ไม่รองรับการแปลงรูป");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("แปลงรูปไม่สำเร็จ")), "image/webp", 0.8));
    const base = file.name.replace(/\.[^.]+$/, "") || "product-image";
    return new File([blob], `${base}.webp`, { type: "image/webp" });
  } finally { bitmap.close(); }
}

async function uploadWebp(file: File): Promise<string> {
  const form = new FormData(); form.set("file", file);
  const response = await fetch("/api/admin/products/upload", { method: "POST", body: form });
  const result = await response.json() as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error ?? "อัปโหลดรูปไม่สำเร็จ");
  return result.url;
}

export function ProductManager({ products }: { products: Product[] }) {
  const [draft, setDraft] = useState<Draft>(blank);
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [captionCopied, setCaptionCopied] = useState(false);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  function generateSku() {
    set("sku", nextSku(draft.style, draft.category, products, draft.sku));
  }

  async function copyCaption() {
    const link = `${window.location.origin}/p/${encodeURIComponent(draft.sku)}`;
    const measurements = [draft.chest_inch && `อก ${draft.chest_inch} นิ้ว`, draft.waist_inch && `เอว ${draft.waist_inch} นิ้ว`, draft.length_inch && `ยาว ${draft.length_inch} นิ้ว`].filter(Boolean).join(" · ");
    const caption = [
      `✨ ${draft.title || "สินค้าใหม่จาก DD SHOP"}`,
      `${styles.find((style) => style === draft.style)?.toUpperCase()} · ${draft.size_label}${measurements ? ` · ${measurements}` : ""}`,
      draft.condition_badge ? `สภาพ: ${draft.condition_badge}` : "",
      `ราคา ฿${Number(draft.price || 0).toLocaleString("th-TH")}`,
      `ชิ้นเดียวในร้าน รหัส ${draft.sku}`,
      `ดูรายละเอียด/สั่งซื้อ: ${link}`,
      "#DDShop #เสื้อผ้ามือสอง #แฟชั่นเกาหลี #แฟชั่นญี่ปุ่น",
    ].filter(Boolean).join("\n");
    await navigator.clipboard.writeText(caption);
    setCaptionCopied(true);
    setTimeout(() => setCaptionCopied(false), 1800);
  }

  function edit(product: Product) {
    setDraft({ id: product.id, sku: product.sku, title: product.title, description: product.description ?? "", style: product.style, category: product.category, size_label: product.size_label, chest_inch: product.chest_inch?.toString() ?? "", waist_inch: product.waist_inch?.toString() ?? "", length_inch: product.length_inch?.toString() ?? "", condition_badge: product.condition_badge ?? "", price: product.price.toString(), images: product.images, status: product.status, source_ingestion_key: product.source_ingestion_key ?? null, draft_review_notes: product.draft_review_notes ?? [] });
    setFiles([]); setMessage(""); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function duplicate(product: Product) {
    edit(product);
    setDraft({ id: undefined, sku: nextSku(product.style, product.category, products), title: `${product.title} (สำเนา)`, description: product.description ?? "", style: product.style, category: product.category, size_label: product.size_label, chest_inch: product.chest_inch?.toString() ?? "", waist_inch: product.waist_inch?.toString() ?? "", length_inch: product.length_inch?.toString() ?? "", condition_badge: product.condition_badge ?? "", price: product.price.toString(), images: [...product.images], status: "draft", source_ingestion_key: null, draft_review_notes: ["สำเนาสินค้า: ตรวจสภาพและข้อมูลก่อนเผยแพร่"] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const uploaded = await Promise.all(files.map(async (file) => uploadWebp(await imageToWebp(file))));
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("กรุณาเข้าสู่ระบบใหม่");
      const payload: Database["public"]["Tables"]["products"]["Insert"] = { sku: draft.sku.trim(), title: draft.title.trim(), description: draft.description.trim() || null, style: draft.style, category: draft.category, size_label: draft.size_label, chest_inch: draft.chest_inch ? Number(draft.chest_inch) : null, waist_inch: draft.waist_inch ? Number(draft.waist_inch) : null, length_inch: draft.length_inch ? Number(draft.length_inch) : null, condition_badge: draft.condition_badge.trim() || null, price: Number(draft.price), images: [...draft.images, ...uploaded], status: draft.status, source_ingestion_key: draft.source_ingestion_key, draft_review_notes: draft.draft_review_notes, ...(draft.id ? { id: draft.id } : { created_by: user.id }) };
      const { error } = await supabase.from("products").upsert(payload);
      if (error) throw new Error(error.message);
      setMessage(draft.id ? "บันทึกสินค้าแล้ว" : "เพิ่มสินค้าแล้ว"); setDraft(blank); setFiles([]); window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ"); }
    finally { setBusy(false); }
  }

  async function publish(productId: string) {
    if (!window.confirm("ยืนยันว่าตรวจรูป ราคา ไซส์ และตำหนิของสินค้านี้แล้ว และต้องการเผยแพร่ให้ลูกค้าเห็น?")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/admin/products/drafts/${encodeURIComponent(productId)}/publish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirmed: true }) });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "เผยแพร่สินค้าไม่สำเร็จ");
      window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "เผยแพร่สินค้าไม่สำเร็จ"); }
    finally { setBusy(false); }
  }

  return <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
    <section className="rounded-2xl border border-stone-200 bg-card p-5 sm:p-7">
      <h2 className="mb-5 text-xl font-semibold">{draft.id ? "แก้ไขสินค้า" : "เพิ่มสินค้า"}</h2>
      {message && <p role="status" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <div className="text-sm"><label htmlFor="product-sku">SKU</label><div className="mt-1 flex gap-2"><input id="product-sku" required value={draft.sku} onChange={(e) => set("sku", e.target.value)} className="min-w-0 flex-1 rounded-lg border p-2.5" /><button type="button" onClick={generateSku} className="shrink-0 rounded-lg border border-primary/30 px-3 text-xs font-medium text-primary">สร้าง SKU</button></div></div>
        <label className="text-sm">ชื่อสินค้า<input required value={draft.title} onChange={(e) => set("title", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <label className="text-sm">สไตล์<select value={draft.style} onChange={(e) => set("style", e.target.value as ProductStyle)} className="mt-1 w-full rounded-lg border p-2.5">{styles.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm">ประเภท<select value={draft.category} onChange={(e) => set("category", e.target.value as ProductCategory)} className="mt-1 w-full rounded-lg border p-2.5">{categories.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm">ไซส์<select value={draft.size_label} onChange={(e) => set("size_label", e.target.value as ProductSizeLabel)} className="mt-1 w-full rounded-lg border p-2.5">{sizes.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm">ราคา (บาท)<input required type="number" min="0" step="0.01" value={draft.price} onChange={(e) => set("price", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        {([ ["chest_inch", "อก (นิ้ว)"], ["waist_inch", "เอว (นิ้ว)"], ["length_inch", "ความยาว (นิ้ว)"] ] as const).map(([key, label]) => <label key={key} className="text-sm">{label}<input type="number" min="0" step="0.1" value={draft[key]} onChange={(e) => set(key, e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>)}
        <div className="sm:col-span-2"><p className="mb-2 text-xs font-medium text-stone-500">แม่แบบสัดส่วนมาตรฐาน (แก้ตัวเลขหลังเลือกได้)</p><div className="flex flex-wrap gap-2">{sizePresets.map((preset) => <button key={preset.label} type="button" onClick={() => setDraft((current) => ({ ...current, size_label: preset.size, chest_inch: String(preset.chest), waist_inch: String(preset.waist), length_inch: String(preset.length) }))} className="rounded-full border bg-white px-3 py-1.5 text-xs hover:border-primary hover:text-primary">{preset.label} · อก {preset.chest}" เอว {preset.waist}" ยาว {preset.length}"</button>)}</div></div>
        <label className="text-sm sm:col-span-2">สภาพ / ป้ายกำกับ<input value={draft.condition_badge} onChange={(e) => set("condition_badge", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <label className="text-sm sm:col-span-2">รายละเอียด<textarea rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <div className="rounded-xl border border-rose-100 bg-rose-50/60 p-4 sm:col-span-2"><p className="text-sm font-semibold">แคปชันขายพร้อมแชร์</p><p className="mt-1 text-xs text-stone-600">สร้างข้อความสำหรับ Facebook, Instagram, TikTok และ LINE OpenChat จากข้อมูลสินค้า</p><button type="button" onClick={copyCaption} disabled={!draft.sku} className="mt-3 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white disabled:opacity-50">{captionCopied ? "คัดลอกแล้ว ✓" : "คัดลอกแคปชัน"}</button></div>
        <label className="text-sm sm:col-span-2">รูปสินค้า (จะแปลงเป็น WebP ไม่เกิน 1080px, quality 0.8)<input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="mt-1 block w-full rounded-lg border p-2.5" /></label>
        <div className="flex flex-wrap gap-3 sm:col-span-2"><button disabled={busy} className="rounded-xl bg-primary px-5 py-3 font-medium text-white disabled:opacity-50">{busy ? "กำลังบันทึก..." : draft.id ? "บันทึกการแก้ไข" : "เพิ่มสินค้า"}</button><button type="button" onClick={() => { setDraft(blank); setFiles([]); setMessage(""); }} className="rounded-xl border px-5 py-3">ล้างฟอร์ม</button></div>
      </form>
    </section>
    <section><h2 className="mb-4 text-xl font-semibold">สินค้าล่าสุด ({products.length})</h2><div className="space-y-3">{products.map((p) => <article key={p.id} className="rounded-xl border border-stone-200 bg-card p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs text-stone-500">{p.sku} · <span className={`rounded-full px-2 py-0.5 ${STATUS_META[p.status].badgeClass}`}>{STATUS_META[p.status].label}</span></p><h3 className="font-semibold">{p.title}</h3><p className="text-sm">฿{p.price.toLocaleString("th-TH")}</p>{p.status === "draft" && p.draft_review_notes?.length ? <ul className="mt-2 list-inside list-disc text-xs text-amber-800">{p.draft_review_notes.map((note, index) => <li key={`${p.id}-${index}`}>{note}</li>)}</ul> : null}</div><div className="flex shrink-0 flex-col gap-2"><button onClick={() => edit(p)} className="rounded-lg border px-3 py-1.5 text-sm">แก้ไข</button><button onClick={() => duplicate(p)} className="rounded-lg border border-primary/30 px-3 py-1.5 text-sm text-primary">Duplicate Product</button>{p.status === "draft" && <button disabled={busy} onClick={() => publish(p.id)} className="rounded-lg bg-emerald-700 px-3 py-1.5 text-sm text-white disabled:opacity-50">ตรวจแล้ว · เผยแพร่</button>}</div></div></article>)}{products.length === 0 && <p className="rounded-xl border bg-card p-5 text-sm text-stone-500">ยังไม่มีสินค้า</p>}</div></section>
  </div>;
}
