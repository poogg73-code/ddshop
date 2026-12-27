"use client";

import { useState } from "react";
import type { Database, Product, ProductCategory, ProductSizeLabel, ProductStyle } from "@/types/database";
import { createClient } from "@/lib/supabase/client";

type Draft = {
  id?: string; sku: string; title: string; description: string; style: ProductStyle;
  category: ProductCategory; size_label: ProductSizeLabel; chest_inch: string;
  waist_inch: string; length_inch: string; condition_badge: string; price: string;
  images: string[];
};
const blank: Draft = { sku: "", title: "", description: "", style: "korean", category: "dress", size_label: "F", chest_inch: "", waist_inch: "", length_inch: "", condition_badge: "", price: "", images: [] };
const styles: ProductStyle[] = ["korean", "japanese", "chinese"];
const categories: ProductCategory[] = ["dress", "top", "skirt", "pants", "outerwear"];
const sizes: ProductSizeLabel[] = ["F", "S", "M", "L", "XL"];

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
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  function edit(product: Product) {
    setDraft({ id: product.id, sku: product.sku, title: product.title, description: product.description ?? "", style: product.style, category: product.category, size_label: product.size_label, chest_inch: product.chest_inch?.toString() ?? "", waist_inch: product.waist_inch?.toString() ?? "", length_inch: product.length_inch?.toString() ?? "", condition_badge: product.condition_badge ?? "", price: product.price.toString(), images: product.images });
    setFiles([]); setMessage(""); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function duplicate(product: Product) {
    edit(product);
    setDraft({ id: undefined, sku: `${product.sku}-COPY`, title: `${product.title} (สำเนา)`, description: product.description ?? "", style: product.style, category: product.category, size_label: product.size_label, chest_inch: product.chest_inch?.toString() ?? "", waist_inch: product.waist_inch?.toString() ?? "", length_inch: product.length_inch?.toString() ?? "", condition_badge: product.condition_badge ?? "", price: product.price.toString(), images: [...product.images] });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const uploaded = await Promise.all(files.map(async (file) => uploadWebp(await imageToWebp(file))));
      const supabase = createClient();
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("กรุณาเข้าสู่ระบบใหม่");
      const payload: Database["public"]["Tables"]["products"]["Insert"] = { sku: draft.sku.trim(), title: draft.title.trim(), description: draft.description.trim() || null, style: draft.style, category: draft.category, size_label: draft.size_label, chest_inch: draft.chest_inch ? Number(draft.chest_inch) : null, waist_inch: draft.waist_inch ? Number(draft.waist_inch) : null, length_inch: draft.length_inch ? Number(draft.length_inch) : null, condition_badge: draft.condition_badge.trim() || null, price: Number(draft.price), images: [...draft.images, ...uploaded], ...(draft.id ? { id: draft.id } : { created_by: user.id }) };
      const { error } = await supabase.from("products").upsert(payload);
      if (error) throw new Error(error.message);
      setMessage(draft.id ? "บันทึกสินค้าแล้ว" : "เพิ่มสินค้าแล้ว"); setDraft(blank); setFiles([]); window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "บันทึกไม่สำเร็จ"); }
    finally { setBusy(false); }
  }

  return <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.9fr)]">
    <section className="rounded-2xl border border-stone-200 bg-card p-5 sm:p-7">
      <h2 className="mb-5 text-xl font-semibold">{draft.id ? "แก้ไขสินค้า" : "เพิ่มสินค้า"}</h2>
      {message && <p role="status" className="mb-4 rounded-lg bg-rose-50 p-3 text-sm text-rose-700">{message}</p>}
      <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">SKU<input required value={draft.sku} onChange={(e) => set("sku", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <label className="text-sm">ชื่อสินค้า<input required value={draft.title} onChange={(e) => set("title", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <label className="text-sm">สไตล์<select value={draft.style} onChange={(e) => set("style", e.target.value as ProductStyle)} className="mt-1 w-full rounded-lg border p-2.5">{styles.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm">ประเภท<select value={draft.category} onChange={(e) => set("category", e.target.value as ProductCategory)} className="mt-1 w-full rounded-lg border p-2.5">{categories.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm">ไซส์<select value={draft.size_label} onChange={(e) => set("size_label", e.target.value as ProductSizeLabel)} className="mt-1 w-full rounded-lg border p-2.5">{sizes.map((v) => <option key={v}>{v}</option>)}</select></label>
        <label className="text-sm">ราคา (บาท)<input required type="number" min="0" step="0.01" value={draft.price} onChange={(e) => set("price", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        {([ ["chest_inch", "อก (นิ้ว)"], ["waist_inch", "เอว (นิ้ว)"], ["length_inch", "ความยาว (นิ้ว)"] ] as const).map(([key, label]) => <label key={key} className="text-sm">{label}<input type="number" min="0" step="0.1" value={draft[key]} onChange={(e) => set(key, e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>)}
        <label className="text-sm sm:col-span-2">สภาพ / ป้ายกำกับ<input value={draft.condition_badge} onChange={(e) => set("condition_badge", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <label className="text-sm sm:col-span-2">รายละเอียด<textarea rows={3} value={draft.description} onChange={(e) => set("description", e.target.value)} className="mt-1 w-full rounded-lg border p-2.5" /></label>
        <label className="text-sm sm:col-span-2">รูปสินค้า (จะแปลงเป็น WebP ไม่เกิน 1080px, quality 0.8)<input type="file" accept="image/*" multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} className="mt-1 block w-full rounded-lg border p-2.5" /></label>
        <div className="flex flex-wrap gap-3 sm:col-span-2"><button disabled={busy} className="rounded-xl bg-primary px-5 py-3 font-medium text-white disabled:opacity-50">{busy ? "กำลังบันทึก..." : draft.id ? "บันทึกการแก้ไข" : "เพิ่มสินค้า"}</button><button type="button" onClick={() => { setDraft(blank); setFiles([]); setMessage(""); }} className="rounded-xl border px-5 py-3">ล้างฟอร์ม</button></div>
      </form>
    </section>
    <section><h2 className="mb-4 text-xl font-semibold">สินค้าล่าสุด ({products.length})</h2><div className="space-y-3">{products.map((p) => <article key={p.id} className="rounded-xl border border-stone-200 bg-card p-4"><div className="flex items-start justify-between gap-3"><div><p className="text-xs text-stone-500">{p.sku} · {p.status}</p><h3 className="font-semibold">{p.title}</h3><p className="text-sm">฿{p.price.toLocaleString("th-TH")}</p></div><div className="flex shrink-0 flex-col gap-2"><button onClick={() => edit(p)} className="rounded-lg border px-3 py-1.5 text-sm">แก้ไข</button><button onClick={() => duplicate(p)} className="rounded-lg border border-primary/30 px-3 py-1.5 text-sm text-primary">Duplicate Product</button></div></div></article>)}{products.length === 0 && <p className="rounded-xl border bg-card p-5 text-sm text-stone-500">ยังไม่มีสินค้า</p>}</div></section>
  </div>;
}
