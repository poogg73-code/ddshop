import { createHash } from "node:crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { authenticateOpenbotMachine } from "@/lib/openbot/machine-auth";

export const runtime = "nodejs";
const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const expectedOrigin = (process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin).replace(/\/$/, "");
  if (origin && origin !== expectedOrigin) return NextResponse.json({ error: "Origin ไม่ตรงกับเว็บไซต์" }, { status: 403, headers: noStore });

  const auth = await authenticateOpenbotMachine(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: noStore });

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_UPLOAD_BYTES + 64 * 1024) return NextResponse.json({ error: "ไฟล์อัปโหลดใหญ่เกินกำหนด" }, { status: 413, headers: noStore });

  let form: FormData;
  try { form = await request.formData(); }
  catch { return NextResponse.json({ error: "อ่านไฟล์อัปโหลดไม่สำเร็จ" }, { status: 400, headers: noStore }); }
  const file = form.get("file");
  if (!(file instanceof File) || file.type !== "image/webp" || file.size < 12 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "ต้องเป็นไฟล์ WebP ขนาดไม่เกิน 8 MB" }, { status: 400, headers: noStore });
  }
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (new TextDecoder().decode(signature.slice(0, 4)) !== "RIFF" || new TextDecoder().decode(signature.slice(8, 12)) !== "WEBP") {
    return NextResponse.json({ error: "ไฟล์รูปไม่ใช่ WebP ที่ถูกต้อง" }, { status: 400, headers: noStore });
  }
  const ingestionKey = form.get("ingestion_key");
  const imageIndex = Number(form.get("image_index"));
  if (typeof ingestionKey !== "string" || !/^[A-Za-z0-9._:-]{16,128}$/.test(ingestionKey) || !Number.isInteger(imageIndex) || imageIndex < 0 || imageIndex > 7) {
    return NextResponse.json({ error: "ต้องส่ง ingestion_key และ image_index (0–7) เพื่อกันอัปโหลดซ้ำ" }, { status: 400, headers: noStore });
  }
  const stableKey = `products/openbot/${createHash("sha256").update(`${auth.pairingId}:${ingestionKey}:${imageIndex}`).digest("hex")}.webp`;

  const config = {
    accountId: process.env.R2_ACCOUNT_ID,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucket: process.env.R2_BUCKET_NAME,
    publicUrl: (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL)?.replace(/\/$/, ""),
  };
  if (!config.accountId || !config.accessKeyId || !config.secretAccessKey || !config.bucket || !config.publicUrl) {
    return NextResponse.json({ error: "ยังไม่ได้ตั้งค่า Cloudflare R2" }, { status: 503, headers: noStore });
  }
  try {
    const r2 = new S3Client({ region: "auto", endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`, credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey } });
    await r2.send(new PutObjectCommand({ Bucket: config.bucket, Key: stableKey, Body: Buffer.from(await file.arrayBuffer()), ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }));
    return NextResponse.json({ url: `${config.publicUrl}/${stableKey}`, key: stableKey, size: file.size }, { status: 201, headers: noStore });
  } catch {
    return NextResponse.json({ error: "Cloudflare R2 อัปโหลดไม่สำเร็จ" }, { status: 502, headers: noStore });
  }
}
