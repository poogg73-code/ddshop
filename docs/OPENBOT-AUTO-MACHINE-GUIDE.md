# คู่มือเชื่อม OpenBot กับ DD SHOP บน AUTO MACHINE

คู่มือนี้ใช้ตั้ง OpenBot ให้รับโฟลเดอร์รูปสินค้า แปลง/อัปโหลดรูป ส่งข้อมูลสินค้าเข้า DD SHOP เป็น Draft และย้ายไฟล์ตามผล จากนั้น Admin/Staff ตรวจสินค้าและกดเผยแพร่เอง

## สถานะก่อนเริ่ม

- โค้ดหน้าตั้งค่า OpenBot และ API อยู่ใน repo และ push ขึ้น GitHub แล้ว
- migration `supabase/product-drafts.sql` และ `supabase/openbot-admin-settings.sql` รันใน Supabase แล้ว
- **Production ยังต้อง deploy Worker ก่อน**: `https://ddshop.qd-service.app/admin/settings/openbot` จะยัง 404 จนกว่า Wrangler จะเชื่อมบัญชี Cloudflare และ deploy commit ล่าสุดสำเร็จ
- ชื่อ/รุ่นของ OpenBot ที่ติดตั้งบน AUTO MACHINE ยังไม่ทราบ คู่มือนี้จึงระบุค่าที่ต้องตั้งกับ contract ของ API โดยไม่สมมติชื่อปุ่มใน UI

## ภาพรวมการทำงาน

```text
โฟลเดอร์สินค้าใน AUTO MACHINE
    ↓ OpenBot อ่านรูป + price.txt + measurements.txt
รูป WebP → POST /api/openbot/v1/images → Cloudflare R2
ข้อมูล JSON + URL รูป → POST /api/admin/products/drafts → Supabase Draft
    ↓
ผลสำเร็จย้ายไป 02_DRAFT_CREATED / ข้อมูลไม่ครบย้ายไป 03_NEEDS_REVIEW
    ↓
Admin/Staff ตรวจใน /admin/products แล้วกดเผยแพร่
```

การตั้งเวลาในหน้าหลังบ้านเป็นค่าที่ Config API ส่งให้ watcher; **หน้า DD SHOP ไม่ได้เปิดเครื่องหรือสั่ง OpenBot ให้ทำงานตามเวลาเอง** ต้องตั้ง watcher/schedule ใน OpenBot บน AUTO MACHINE อีกชั้นหนึ่ง

## 1. เตรียมบัญชีและ Worker

1. ใช้บัญชี DD SHOP ที่เป็น `admin` และตั้ง TOTP 2FA เรียบร้อย
2. ให้ Cloudflare Worker มี Secrets ต่อไปนี้อยู่แล้ว โดยห้ามส่งค่า secret ในแชตหรือ commit ลง Git:
   - `SUPABASE_SERVICE_ROLE_KEY` สำหรับตรวจ pairing และเขียน ingestion ผ่าน server เท่านั้น
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`
   - `R2_PUBLIC_URL` หรือ `NEXT_PUBLIC_R2_PUBLIC_URL`
3. ถ้าเปิดหน้า production แล้วเจอ 404 ให้ deploy Worker รุ่นล่าสุดก่อน วิธี deploy และการลงชื่อเข้าใช้ Cloudflare อยู่ในหัวข้อ [Deploy เมื่อเจอ 404](#deploy-เมื่อเจอ-404)

## 2. ตั้งกติกาและจับคู่ AUTO MACHINE

1. เปิด `https://ddshop.qd-service.app/admin/settings/openbot`
2. ที่ **กติกาการรับสินค้า**:
   - เปิด **เปิดรับ Draft จากเครื่องที่จับคู่** เมื่อต้องการให้เครื่องเริ่มส่งงาน
   - ตั้งรูปขั้นต่ำ/สูงสุด (API จำกัดสูงสุด 8 รูป และแต่ละไฟล์ไม่เกิน 8 MB)
   - เปิด **ต้องระบุแหล่งราคา** เพื่อบังคับให้ OpenBot ส่ง `price_source`
   - ระบุชื่อโฟลเดอร์รับงาน, รอตรวจ, และสร้าง Draft แล้ว
   - ตั้งเวลาที่ watcher ควรเริ่มรอบงานเป็นเวลาไทย
   - กด **บันทึกกติกา OpenBot**
3. ที่ **จับคู่ AUTO MACHINE** ใส่ชื่อเครื่อง เช่น `AUTO-MACHINE-01` เลือกอายุ 7–90 วัน แล้วกด **ออกโทเคน**
4. คัดลอกโทเคนทันที เก็บใน Secret Store/Credential Manager ที่ OpenBot เรียกได้ โทเคนจะแสดงครั้งเดียวเท่านั้น ฐานข้อมูลเก็บแค่ SHA-256 hash
5. ห้ามวางโทเคนใน prompt, Discord/LINE, ไฟล์ workflow ที่ commit ได้ หรือภาพหน้าจอ หากหลุดให้กด **เพิกถอน** แล้วออกโทเคนใหม่
6. หน้านี้แสดงเวลาใช้ล่าสุดและผลสร้าง/ซ้ำ/ไม่ผ่าน/ผิดพลาด เมื่อเครื่องยิง API สำเร็จ

## 3. เตรียมโฟลเดอร์สินค้าบน AUTO MACHINE

แนะนำหนึ่งโฟลเดอร์ต่อสินค้า 1 ชิ้น (สินค้าร้านเป็น one-of-one):

```text
DD_SHOP_AUTO/
├─ 01_INBOX/
│  └─ item-2027-001/
│     ├─ front.webp
│     ├─ back.webp
│     ├─ label.webp
│     ├─ price.txt
│     ├─ measurements.txt
│     ├─ condition.txt
│     └─ sku.txt
├─ 02_DRAFT_CREATED/
├─ 03_NEEDS_REVIEW/
└─ 04_ERROR/
```

ตัวอย่างไฟล์ข้อมูล:

```text
# price.txt — ราคาที่คนกำหนดหรือราคาจากกฎของร้าน ห้ามให้ AI เดา
price=390
price_source=price_file
```

```text
# measurements.txt — วัดจริงเป็นนิ้ว ถ้าไม่ทราบให้เขียน unknown
size_label=M
chest_inch=38
waist_inch=32
length_inch=25
```

```text
# condition.txt — คนตรวจสภาพจริง
ตำหนิเล็กน้อยบริเวณปลายแขนด้านซ้าย
```

```text
# sku.txt — ถ้ามี SKU อยู่แล้วให้ใช้ค่านี้; ต้องไม่ซ้ำกับสินค้าปัจจุบัน
KR-TOP-042
```

รูปที่จะส่งต้องเป็น WebP จริง (RIFF/WEBP), ขนาดไม่เกิน 8 MB และควรย่อด้านยาวสุดไม่เกิน 1080 px, quality 0.8 ตามแนวทางของ DD SHOP หาก OpenBot ที่ลงไว้แปลง WebP ไม่ได้ ให้ใช้ตัวแปลงภาพที่เชื่อถือได้ในเครื่องก่อนเริ่ม workflow

## 4. ตั้ง Workflow/Agent ใน OpenBot

ชื่อเมนูขึ้นอยู่กับ OpenBot รุ่นที่ติดตั้ง แต่ workflow ต้องมีความสามารถเหล่านี้:

1. **Local folder access** อ่าน `01_INBOX` และย้ายโฟลเดอร์ไปยังปลายทางตามผล
2. **HTTP request** เรียก GET/POST ไปที่ DD SHOP พร้อม `Authorization` header
3. **Image conversion** สร้าง WebP ตามข้อกำหนดข้างต้น (ถ้า OpenBot ไม่มี ให้แปลงก่อนด้วยเครื่องมือในเครื่อง)
4. **Vision/text extraction** เสนอชื่อ/คำอธิบาย/สไตล์/หมวดจากรูปได้ แต่ห้ามแต่งราคา สัดส่วน ไซส์ หรือยืนยันว่าไม่มีตำหนิ
5. **Schedule** ตั้งเวลาจากหน้า OpenBot เองให้ตรงกับเวลาใน DD SHOP settings; ค่าจาก Config API อย่างเดียวไม่สร้าง scheduled job
6. Prompt/agent instructions แนะนำให้ใช้ข้อความนี้:

```text
คุณเป็นผู้ช่วยลงสินค้า DD SHOP ทำงานทีละโฟลเดอร์ใน 01_INBOX เท่านั้น
อ่าน price.txt, measurements.txt, condition.txt และ sku.txt ก่อนสร้าง listing
ห้ามเดาราคา ห้ามเดาสัดส่วน/ไซส์ และห้ามสรุปว่าไม่มีตำหนิจากภาพ
ถ้าข้อมูลที่ต้องใช้หายหรือขัดแย้ง ให้บันทึกเหตุผลลง review_notes แล้วส่งเข้า Draft เพื่อให้คนตรวจ
แปลงรูปเป็น WebP ไม่เกิน 1080px และ quality 0.8; ส่งรูปได้ไม่เกินจำนวนที่ Config API กำหนด
เรียก API ตามคู่มือด้วย pairing token จาก Secret Store ห้ามพิมพ์ token ใน log หรือ prompt
สร้างได้เฉพาะ Draft ห้ามเผยแพร่สินค้า ห้ามแก้ราคา/สต็อกหลังสร้าง และห้ามเข้าถึงออเดอร์/ข้อมูลลูกค้า
ย้ายโฟลเดอร์ไป 02_DRAFT_CREATED เมื่อ API ตอบ created หรือ already_exists
ย้ายไป 03_NEEDS_REVIEW เมื่อข้อมูลไม่ครบ/ไม่ผ่าน validation; ถ้าเป็น server error ให้คงงานไว้และ retry ด้วย ingestion key เดิม
```

## 5. API contract และทดสอบจาก PowerShell 7+

ไม่ต้องใส่โทเคนลง URL ให้เก็บไว้ใน Secret Store แล้วให้ process ของ OpenBot ตั้ง environment variable `OPENBOT_API_TOKEN` ขณะทำงาน

### 5.1 อ่าน config

```powershell
$base = 'https://ddshop.qd-service.app'
$headers = @{ Authorization = "Bearer $env:OPENBOT_API_TOKEN" }
$config = Invoke-RestMethod -Method Get -Uri "$base/api/openbot/v1/config" -Headers $headers
$config | Format-List
```

Config response มี `image_upload_url`, `intake_url`, จำนวนภาพ, ชื่อโฟลเดอร์, เวลา/เขตเวลา และ `publish_automatically: false`

### 5.2 อัปโหลดรูป WebP

สร้าง `ingestion_key` เดียวต่อสินค้า (SHA-256 hex ของ manifest/ไฟล์ต้นฉบับ) แล้วใช้ `image_index` ตั้งแต่ 0 ถึง 7 ทุกครั้งที่ retry ต้องส่ง key/index เดิมเพื่อให้ R2 ใช้ object path เดิม ตัวอย่างสร้าง key จาก hash ของทุกไฟล์ใน item folder:

```powershell
$itemDir = '.\01_INBOX\item-2027-001'
$manifest = (Get-ChildItem -LiteralPath $itemDir -File | Sort-Object Name | ForEach-Object {
  "$($_.Name):$((Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash)"
}) -join "`n"
$itemKey = [Convert]::ToHexString([Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($manifest))).ToLowerInvariant()
```

จากนั้นอัปโหลดแต่ละ WebP:

```powershell
$headers = @{ Authorization = "Bearer $env:OPENBOT_API_TOKEN" }
$imageFiles = @("$itemDir\front.webp", "$itemDir\back.webp", "$itemDir\label.webp")
$imageUrls = @()
for ($i = 0; $i -lt $imageFiles.Count; $i++) {
  $form = @{
    file = Get-Item $imageFiles[$i]
    ingestion_key = $itemKey
    image_index = [string]$i
  }
  $uploaded = Invoke-RestMethod -Method Post -Uri $config.image_upload_url -Headers $headers -Form $form
  $imageUrls += $uploaded.url
}
```

API รับ multipart field `file`, `ingestion_key`, `image_index` และคืน public R2 URL

### 5.3 ส่งข้อมูลสินค้าเป็น Draft

```powershell
$draft = @{
  source_ingestion_key = $itemKey
  sku = 'KR-TOP-042'
  title = 'เสื้อเชิ้ตแขนยาวทรง Relaxed'
  description = 'ผ้านุ่ม ทรงหลวม ใส่ได้หลายโอกาส'
  style = 'korean'             # korean | japanese | chinese
  category = 'top'             # dress | top | skirt | pants | outerwear
  size_label = 'M'             # F | S | M | L | XL
  measurements = @{ chest_inch = 38; waist_inch = 32; length_inch = 25 }
  condition_badge = 'ตำหนิเล็กน้อยปลายแขนซ้าย'
  price = 390
  price_source = 'price_file'  # price_file | store_rule | staff_entered
  images = $imageUrls
  review_notes = @('ตรวจตำหนิจริงก่อนเผยแพร่')
}
$result = Invoke-RestMethod -Method Post -Uri $config.intake_url -Headers $headers `
  -ContentType 'application/json' -Body ($draft | ConvertTo-Json -Depth 8)
$result | Format-List
```

`source_ingestion_key` เดิมจะได้ผล `already_exists` แทนการสร้างสินค้าซ้ำ ส่วน SKU ที่ซ้ำจะถูกปฏิเสธและต้องให้คนกำหนด SKU ใหม่

## 6. จัดการผลลัพธ์และข้อผิดพลาด

| ผลจาก API | การทำต่อ |
| --- | --- |
| HTTP 201, `already_exists: false` | ย้ายโฟลเดอร์ไป `02_DRAFT_CREATED` |
| HTTP 200, `already_exists: true` | งานเคยเข้าแล้ว ย้ายไป `02_DRAFT_CREATED` ไม่สร้าง SKU ใหม่ |
| HTTP 400 หรือ 409 | แก้ข้อมูล/SKU แล้วให้คนตรวจ ย้ายไป `03_NEEDS_REVIEW` |
| HTTP 401 | token ปิด/หมดอายุ/เพิกถอน หรือ OpenBot intake ถูกปิด; ให้ Admin ตรวจหน้า settings |
| HTTP 502/503 | เก็บโฟลเดอร์ไว้ที่ Inbox และ retry ด้วย ingestion key เดิม อย่าออก key ใหม่ |

จากนั้น Admin/Staff เปิด `/admin/products` ตรวจชื่อ รูป ราคา ไซส์ และตำหนิ แล้วกด **ตรวจแล้ว · เผยแพร่** เอง

## 7. ความปลอดภัยและขอบเขต

- Token ใช้ได้กับ config, WebP upload และสร้าง Draft เท่านั้น; ไม่มีสิทธิ์ publish, จัดการออเดอร์, ตรวจเงิน หรืออ่านข้อมูลลูกค้า
- Token อายุจำกัดและเพิกถอนได้จาก `/admin/settings/openbot`; อย่าใช้ service-role key เป็น token ของเครื่อง
- อย่าส่งรูปที่มีข้อมูลส่วนบุคคลหรือเอกสารลูกค้าเข้า Vision model
- ตั้งค่า `OPENBOT_API_TOKEN` ใน Secret Store/credential store ของ OpenBot; ห้ามใส่ raw token ใน workflow export, source control หรือ logs
- API ไม่ได้ทำ OCR/ตรวจสลิป/ตัดสต็อก/พิมพ์ใบปะหน้า งานเหล่านั้นไม่ได้อยู่ในขอบเขตลงสินค้า

## Deploy เมื่อเจอ 404

Commit ของหน้า OpenBot เดิมถูก push ขึ้น `main` แล้วและ Cloudflare build ผ่าน แต่มี route อัปโหลด WebP เพิ่มเติมในคู่มือรุ่นล่าสุด ซึ่งต้อง build/push/deploy เพิ่ม ส่วน `npm run cf:deploy` ต้องการ Wrangler login/`CLOUDFLARE_API_TOKEN` ซึ่งยังไม่ได้ authorize ในเครื่องนี้ ดังนั้น production อาจยัง 404

ให้ Admin ทำอย่างใดอย่างหนึ่งบนเครื่องที่ deploy:

1. ลงชื่อเข้าใช้ด้วย `npx wrangler login` และอนุมัติสิทธิ์ Workers ตามหน้าจอ Cloudflare แล้วรัน `npm run cf:deploy`; หรือ
2. ตั้ง `CLOUDFLARE_API_TOKEN` ใน secret environment ของเครื่อง deploy ด้วย token ที่มีสิทธิ์ Workers Scripts/Edit และ account ที่ถูกต้อง แล้วรัน `npm run cf:deploy`

ห้ามส่ง API token ในแชตหรือเก็บในไฟล์ repo หลัง deploy ให้เปิด `/admin/settings/openbot` และตรวจว่าหน้า settings ขึ้นแทน 404 จากนั้น pair เครื่องและทดสอบ config API

## สิ่งที่ต้องระบุก่อนทำคู่มือแบบคลิกตามหน้าจอ

ส่งชื่อ OpenBot application, version/build, และภาพหน้า workflow/agent editor (ปิดบัง token/ข้อมูลลับ) เพื่อแปลง contract ด้านบนเป็นขั้นตอนคลิกเมนูจริงได้ ตอนนี้ยังไม่รู้ runtime ที่ลงบน AUTO MACHINE จึงไม่เดาชื่อปุ่มหรือรูปแบบ secret store
