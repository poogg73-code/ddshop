import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/admin/auth";

export const runtime = "nodejs";
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request, context: RouteContext<"/api/admin/products/drafts/[id]/publish">) {
  const url = new URL(request.url);
  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) return NextResponse.json({ error: "Origin ไม่ตรงกับเว็บไซต์" }, { status: 403, headers: noStore });

  const { supabase, user } = await requireAdminRole();
  const { id } = await context.params;
  let confirmed = false;
  try { confirmed = (await request.json() as { confirmed?: unknown }).confirmed === true; } catch { /* handled below */ }
  if (!confirmed) return NextResponse.json({ error: "กรุณายืนยันว่าตรวจข้อมูลสินค้าแล้ว" }, { status: 400, headers: noStore });

  const { data: product, error: readError } = await supabase.from("products").select("id,sku,title,price,images,status,source_ingestion_key").eq("id", id).maybeSingle();
  if (readError || !product) return NextResponse.json({ error: "ไม่พบสินค้า" }, { status: 404, headers: noStore });
  if (product.status === "draft") {
    if (!product.sku.trim() || !product.title.trim() || product.price < 0 || product.images.length === 0) {
      return NextResponse.json({ error: "ต้องมี SKU ชื่อ ราคา และรูปอย่างน้อยหนึ่งรูปก่อนเผยแพร่" }, { status: 400, headers: noStore });
    }
    const { data: updated, error: updateError } = await supabase.from("products").update({ status: "available", draft_review_notes: [] }).eq("id", id).eq("status", "draft").select("id,status,source_ingestion_key").maybeSingle();
    if (updateError || !updated) return NextResponse.json({ error: "เผยแพร่ไม่สำเร็จ กรุณาลองใหม่" }, { status: 409, headers: noStore });
  } else if (product.status !== "available") {
    return NextResponse.json({ error: "สินค้าไม่ได้อยู่ในสถานะ Draft" }, { status: 409, headers: noStore });
  }

  if (product.source_ingestion_key) {
    const { data: event } = await supabase.from("product_ingestion_events").select("id").eq("ingestion_key", product.source_ingestion_key).eq("action", "published").maybeSingle();
    if (!event) {
      const { error: auditError } = await supabase.from("product_ingestion_events").insert({
        product_id: product.id, ingestion_key: product.source_ingestion_key, actor_id: user.id,
        action: "published", details: { sku: product.sku },
      });
      if (auditError && auditError.code !== "23505") return NextResponse.json({ error: "สินค้าเผยแพร่แล้ว แต่บันทึก audit ไม่สำเร็จ" }, { status: 503, headers: noStore });
    }
  }
  return NextResponse.json({ product_id: product.id, status: "available" }, { headers: noStore });
}
