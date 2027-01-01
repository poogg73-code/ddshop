import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/admin/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ProductCategory, ProductSizeLabel, ProductStyle } from "@/types/database";

export const runtime = "nodejs";

const styles: ProductStyle[] = ["korean", "japanese", "chinese"];
const categories: ProductCategory[] = ["dress", "top", "skirt", "pants", "outerwear"];
const sizes: ProductSizeLabel[] = ["F", "S", "M", "L", "XL"];
const noStore = { "Cache-Control": "no-store" };

function isText(value: unknown, max: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

function validMeasurement(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1000);
}

function validImageUrl(value: unknown, publicBase: string): value is string {
  if (typeof value !== "string" || !value.startsWith(`${publicBase}/products/`)) return false;
  try {
    const url = new URL(value);
    return url.origin === new URL(publicBase).origin && url.pathname.startsWith(`${new URL(publicBase).pathname.replace(/\/$/, "")}/products/`)
      && url.pathname.endsWith(".webp") && !url.search && !url.hash && !url.pathname.includes("..") && !url.pathname.includes("\\");
  } catch { return false; }
}

export async function POST(request: Request) {
  const requestUrl = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== requestUrl.origin) {
    return NextResponse.json({ error: "Origin ไม่ตรงกับเว็บไซต์" }, { status: 403, headers: noStore });
  }

  const authorization = request.headers.get("authorization");
  const isMachineRequest = !!authorization;
  let supabase: Awaited<ReturnType<typeof requireAdminRole>>["supabase"] | ReturnType<typeof createAdminClient>;
  let userId: string;
  let pairingId: string | null = null;
  let minImages = 1;
  let maxImages = 8;
  let requirePriceSource = true;
  if (authorization) {
    const match = authorization.match(/^Bearer (ddopenbot_[A-Za-z0-9_-]{40,80})$/);
    if (!match) return NextResponse.json({ error: "Bearer token ไม่ถูกต้อง" }, { status: 401, headers: noStore });
    const admin = createAdminClient();
    const tokenHash = createHash("sha256").update(match[1]).digest("hex");
    const { data: pairing, error: pairingError } = await admin.from("openbot_pairings").select("id,created_by,expires_at,revoked_at").eq("token_hash", tokenHash).maybeSingle();
    const { data: config, error: configError } = await admin.from("openbot_settings").select("enabled,min_images,max_images,require_price_source").eq("id", true).maybeSingle();
    if (pairingError || configError || !pairing || pairing.revoked_at || new Date(pairing.expires_at).getTime() <= Date.now() || !config?.enabled) {
      return NextResponse.json({ error: "เครื่องนี้ยังไม่เชื่อมต่อ โทเคนหมดอายุ/ถูกเพิกถอน หรือ OpenBot ถูกปิดไว้" }, { status: 401, headers: noStore });
    }
    supabase = admin; userId = pairing.created_by; pairingId = pairing.id; minImages = config.min_images; maxImages = config.max_images; requirePriceSource = config.require_price_source;
    await admin.from("openbot_pairings").update({ last_used_at: new Date().toISOString() }).eq("id", pairing.id);
  } else {
    const session = await requireAdminRole();
    supabase = session.supabase; userId = session.user.id;
  }
  const publicBase = (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL || "").replace(/\/$/, "");
  if (!publicBase) return NextResponse.json({ error: "ยังไม่ได้ตั้งค่า URL ของ Cloudflare R2" }, { status: 503, headers: noStore });

  let body: Record<string, unknown>;
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 64 * 1024) return NextResponse.json({ error: "ข้อมูล Draft ใหญ่เกินกำหนด" }, { status: 413, headers: noStore });
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Expected an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON ไม่ถูกต้อง" }, { status: 400, headers: noStore });
  }

  const key = body.source_ingestion_key;
  const measurements = body.measurements as Record<string, unknown> | null;
  const images = body.images;
  const notes = body.review_notes;
  const price = body.price;
  const sku = typeof body.sku === "string" ? body.sku.trim() : "";
  const valid = typeof key === "string" && /^[A-Za-z0-9._:-]{16,128}$/.test(key)
    && /^[A-Za-z0-9][A-Za-z0-9._-]{1,63}$/.test(sku)
    && isText(body.title, 180)
    && (body.description === null || body.description === undefined || typeof body.description === "string" && body.description.length <= 5000)
    && styles.includes(body.style as ProductStyle)
    && categories.includes(body.category as ProductCategory)
    && sizes.includes(body.size_label as ProductSizeLabel)
    && typeof price === "number" && Number.isFinite(price) && price >= 0 && price <= 10_000_000
    && !!measurements && typeof measurements === "object" && !Array.isArray(measurements)
    && validMeasurement(measurements.chest_inch ?? null) && validMeasurement(measurements.waist_inch ?? null) && validMeasurement(measurements.length_inch ?? null)
    && (body.condition_badge === null || body.condition_badge === undefined || typeof body.condition_badge === "string" && body.condition_badge.length <= 300)
    && Array.isArray(images) && images.length >= (isMachineRequest ? minImages : 1) && images.length <= maxImages && images.every((image) => validImageUrl(image, publicBase))
    && (!isMachineRequest || !requirePriceSource || body.price_source === "price_file" || body.price_source === "store_rule" || body.price_source === "staff_entered")
    && Array.isArray(notes) && notes.length <= 20 && notes.every((note) => typeof note === "string" && note.length <= 240);
  if (!valid) {
    if (pairingId) await supabase.from("openbot_ingestion_runs").insert({ pairing_id: pairingId, ingestion_key: typeof key === "string" ? key.slice(0, 128) : null, sku: typeof body.sku === "string" ? body.sku.slice(0, 64) : null, status: "rejected", product_id: null, message: "ข้อมูล Draft ไม่ผ่าน validation" });
    return NextResponse.json({ error: "ข้อมูลสินค้าไม่ครบหรือไม่ผ่าน validation" }, { status: 400, headers: noStore });
  }

  const ingestionKey = key as string;
  const typedMeasurements = measurements as Record<string, unknown>;
  const typedImages = images as string[];
  const reviewNotes = notes as string[];
  const numericPrice = price as number;

  const { data: existing, error: lookupError } = await supabase.from("products").select("id,sku,status").eq("source_ingestion_key", ingestionKey).maybeSingle();
  if (lookupError) return NextResponse.json({ error: "ค้นหา idempotency key ไม่สำเร็จ; ตรวจ migration product-drafts.sql" }, { status: 503, headers: noStore });
  if (existing) {
    const { data: event } = await supabase.from("product_ingestion_events").select("id").eq("ingestion_key", ingestionKey).eq("action", "draft_created").maybeSingle();
    const { error: repairError } = event ? { error: null } : await supabase.from("product_ingestion_events").insert({ product_id: existing.id, ingestion_key: ingestionKey, actor_id: userId, action: "draft_created", details: { sku: existing.sku, repaired_on_retry: true } });
    if (pairingId) await supabase.from("openbot_ingestion_runs").insert({ pairing_id: pairingId, ingestion_key: ingestionKey, sku: existing.sku, status: "duplicate", product_id: existing.id, message: "Idempotency key นี้เคยถูกประมวลผลแล้ว" });
    return NextResponse.json({ product_id: existing.id, status: existing.status, already_exists: true, ...(repairError ? { error: "Draft มีอยู่แล้ว แต่ซ่อม audit event ไม่สำเร็จ กรุณาลองส่งซ้ำ" } : {}) }, { status: repairError ? 503 : 200, headers: noStore });
  }

  const { data: product, error } = await supabase.from("products").insert({
    sku,
    title: (body.title as string).trim(),
    description: typeof body.description === "string" ? body.description.trim() || null : null,
    style: body.style as ProductStyle,
    category: body.category as ProductCategory,
    size_label: body.size_label as ProductSizeLabel,
    chest_inch: (typedMeasurements.chest_inch as number | null | undefined) ?? null,
    waist_inch: (typedMeasurements.waist_inch as number | null | undefined) ?? null,
    length_inch: (typedMeasurements.length_inch as number | null | undefined) ?? null,
    condition_badge: typeof body.condition_badge === "string" ? body.condition_badge.trim() || null : null,
    price: numericPrice,
    images: typedImages,
    status: "draft",
    source_ingestion_key: ingestionKey,
    draft_review_notes: reviewNotes.map((note) => note.trim()).filter(Boolean),
    created_by: userId,
  }).select("id,sku,status").single();

  if (error) {
    if (error.code === "23505") {
      const { data: raced } = await supabase.from("products").select("id,sku,status").eq("source_ingestion_key", ingestionKey).maybeSingle();
      if (raced) return NextResponse.json({ product_id: raced.id, status: raced.status, already_exists: true }, { headers: noStore });
    }
    if (pairingId) await supabase.from("openbot_ingestion_runs").insert({ pairing_id: pairingId, ingestion_key: ingestionKey, sku, status: "failed", product_id: null, message: error.code === "23505" ? "SKU ซ้ำ" : "สร้าง Draft ไม่สำเร็จ" });
    return NextResponse.json({ error: error.code === "23505" ? "SKU นี้มีอยู่แล้ว" : "สร้างสินค้า Draft ไม่สำเร็จ" }, { status: error.code === "23505" ? 409 : 400, headers: noStore });
  }

  const { error: auditError } = await supabase.from("product_ingestion_events").insert({
    product_id: product.id, ingestion_key: ingestionKey, actor_id: userId, action: "draft_created",
    details: { sku: product.sku, image_count: typedImages.length, review_note_count: reviewNotes.length },
  });
  if (auditError) return NextResponse.json({ product_id: product.id, status: product.status, error: "Draft ถูกสร้างแล้ว แต่บันทึก audit ไม่สำเร็จ; ส่งคำขอเดิมซ้ำเพื่อซ่อม audit ได้" }, { status: 503, headers: noStore });
  if (pairingId) await supabase.from("openbot_ingestion_runs").insert({ pairing_id: pairingId, ingestion_key: ingestionKey, sku: product.sku, status: "created", product_id: product.id, message: "สร้าง Draft สำเร็จ; ต้องผ่าน Staff/Admin review ก่อนเผยแพร่" });
  return NextResponse.json({ product_id: product.id, status: product.status, already_exists: false }, { status: 201, headers: noStore });
}
