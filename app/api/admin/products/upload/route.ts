import { randomUUID } from "node:crypto";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/admin/auth";

const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;

export async function POST(request: Request) {
  await requireAdminRole();
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "อ่านไฟล์อัปโหลดไม่สำเร็จ" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File) || file.type !== "image/webp" || file.size < 12 || file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "ต้องเป็นไฟล์ WebP ขนาดไม่เกิน 8MB" }, { status: 400 });
  }
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (new TextDecoder().decode(bytes.slice(0, 4)) !== "RIFF" || new TextDecoder().decode(bytes.slice(8, 12)) !== "WEBP") {
    return NextResponse.json({ error: "ไฟล์รูปไม่ใช่ WebP ที่ถูกต้อง" }, { status: 400 });
  }
  const config = {
    accountId: process.env.R2_ACCOUNT_ID,
    accessKeyId: process.env.R2_ACCESS_KEY_ID,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
    bucket: process.env.R2_BUCKET_NAME,
    publicUrl: (process.env.R2_PUBLIC_URL || process.env.NEXT_PUBLIC_R2_PUBLIC_URL)?.replace(/\/$/, ""),
  };
  if (!config.accountId || !config.accessKeyId || !config.secretAccessKey || !config.bucket || !config.publicUrl) {
    return NextResponse.json({ error: "ยังไม่ได้ตั้งค่า Cloudflare R2" }, { status: 503 });
  }
  try {
    const key = `products/${randomUUID()}.webp`;
    const r2 = new S3Client({ region: "auto", endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`, credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey } });
    await r2.send(new PutObjectCommand({ Bucket: config.bucket, Key: key, Body: Buffer.from(await file.arrayBuffer()), ContentType: "image/webp", CacheControl: "public, max-age=31536000, immutable" }));
    return NextResponse.json({ url: `${config.publicUrl}/${key}` });
  } catch {
    return NextResponse.json({ error: "Cloudflare R2 อัปโหลดไม่สำเร็จ" }, { status: 502 });
  }
}
