# Next Update: DD SHOP AI & Morning Automation

สถานะ: แผนสำหรับเริ่มทำวันพรุ่งนี้ — ยังไม่มีงาน automation ใหม่นอกเหนือจากระบบเดิม

## เป้าหมาย

ให้หลังบ้านช่วยเตรียมงานขาย ตรวจรายการที่ต้องติดตาม และจัดชุดงานแพ็กของก่อนเที่ยง โดยใช้ AI กับงานร่าง/จัดหมวด และใช้กฎจากฐานข้อมูลกับยอดเงินจริง

## ระบบที่มีอยู่แล้ว

- ตรวจสลิปผ่าน EasySlip และเช็กยอดกับ `slip_ref` ซ้ำ
- มีหน้ารวม/รวมบิลออเดอร์ และหน้าพิมพ์ใบปะหน้าแบบชุด
- พนักงานกรอก Tracking ได้จากหลังบ้าน
- มี Smart Address Parser และตัวช่วย SKU/คำบรรยายสินค้า
- Cloudflare Worker มี `scheduled()` สำหรับ Cron ปลดล็อกสต็อกทุก 5 นาที
- มีหน้าตั้งค่าร้าน การเงิน บัญชี และทะเบียนภาษี

## แผนงานรอบเช้า

เสนอให้สร้างสรุปประจำวันเวลา 11:30 น. เวลาไทย (`30 4 * * *` UTC) โดยให้ Cloudflare Cron เป็น scheduler หลัก เพราะ Worker มี Cron อยู่แล้ว

1. สร้าง Morning Operations Brief ใน Dashboard:
   - ยอดออเดอร์ที่ชำระแล้วและยอดรับชำระ
   - ออเดอร์รอตรวจสลิป / พร้อมแพ็ก / ฝากรวม / ที่อยู่ไม่ครบ
   - รายการที่เกินเวลาหรือมีข้อมูลผิดปกติ
2. เตรียม Batch Pack Queue จากออเดอร์ที่จ่ายแล้วและยังไม่ส่ง:
   - เรียงและรวมรายการฝากส่งตามกติกาปัจจุบัน
   - ตรวจว่าที่อยู่มีช่องสำคัญครบ
   - แสดงตัวอย่างใบปะหน้า 100 x 150 มม. ให้พนักงานตรวจแล้วกดพิมพ์
3. เพิ่ม AI Assistant สำหรับสินค้า:
   - เสนอชื่อ หมวดหมู่ สไตล์ คำบรรยาย และแคปชันจากรูป/ข้อมูลที่พนักงานให้
   - เก็บเป็น draft; ต้องมีคนตรวจและกดเผยแพร่
   - ห้ามให้ AI เดาไซส์ ตำหนิ หรือข้อมูลสินค้าจริงจากภาพแล้วเผยแพร่เอง
4. เพิ่มสรุป/ส่งแจ้งเตือน:
   - เริ่มจาก Dashboard และ CSV
   - พิจารณา LINE OA หรือช่องทางอื่นหลังยืนยันบัญชีและค่าใช้จ่าย

## ขอบเขตความปลอดภัย

- การยืนยันเงินใช้ผลจากผู้ให้บริการตรวจสลิป + ตรวจยอด + uniqueness ของ `slip_ref`; AI ทำได้แค่ช่วยจัดคิวรายการผิดปกติ
- การเปลี่ยนสถานะเป็น paid, การคืนเงิน, การลบข้อมูล และการเผยแพร่สินค้า ต้องมี deterministic checks และ audit log
- งานตามเวลาและคิวต้อง idempotent: รันซ้ำแล้วไม่สร้างออเดอร์ รายงาน หรือใบปะหน้าซ้ำ
- การพิมพ์จริงต้องใช้เครื่องพิมพ์ที่เชื่อมกับเครื่องแพ็ก หรือให้พนักงานกดยืนยันใน browser
- เก็บ log ของเวลาเริ่ม/จบ ผลลัพธ์ และรายการที่ข้าม พร้อมหน้าดูประวัติการรัน

## ลำดับทำงาน

1. ทำ Morning Brief และ Pack Queue แบบไม่ส่งข้อความออกนอกระบบ
2. เพิ่ม log และการรันซ้ำอย่างปลอดภัย
3. ทดสอบข้อมูลจริงและการพิมพ์กับพนักงาน
4. ค่อยเชื่อมการแจ้งเตือนหรือ API ขนส่งเมื่อเลือกผู้ให้บริการ
5. เพิ่ม AI draft สำหรับสินค้าและสรุปข้อมูล โดยมีคนอนุมัติ

## ข้อมูลที่ต้องตัดสินใจก่อนเชื่อมบริการภายนอก

- เวลาตัดรอบแพ็กของและวันทำงาน
- ช่องทางแจ้งเตือน (เช่น LINE OA หรืออีเมล)
- ผู้ให้บริการขนส่งและ API ที่ใช้สร้าง Tracking/ใบปะหน้า
- ผู้ให้บริการ AI และขอบเขตข้อมูลสินค้าหรือลูกค้าที่ส่งให้บริการนั้น
- รูปแบบไฟล์บัญชี/ภาษีที่ผู้ทำบัญชีต้องการ

## Acceptance criteria

- Dashboard แสดงงานเช้าวันนี้พร้อมวันที่และเวลารอบงาน
- ยอดและสถานะอ้างจากฐานข้อมูล; ออเดอร์ที่ไม่ผ่านเงื่อนไขไม่เข้าคิวแพ็ก
- พนักงานตรวจ preview และสั่งพิมพ์ได้ โดยไม่พิมพ์หรือส่ง Tracking ซ้ำจากการรันซ้ำ
- AI สร้างได้เฉพาะ draft และไม่เปลี่ยนสถานะการเงิน/สินค้าเอง
- มี audit trail และเห็นสาเหตุเมื่อบางงานล้มเหลว

## แนวทาง OpenBot สำหรับอัปโหลดสินค้า (จากเอกสารแนบ)

เอกสาร `openbot_clothing_upload_workflow.md` เป็น reference workflow: แยกรูปสินค้าเป็นหนึ่งโฟลเดอร์ต่อหนึ่งชิ้น, ให้ Vision สร้าง JSON, ใช้กฎราคาที่คนกำหนด และส่งขึ้นเว็บเป็น Draft เอกสารไม่ได้ระบุชื่อ/รุ่น OpenBot ที่ใช้อยู่ จึงออกแบบส่วนเชื่อมต่อให้เป็น API contract กลางก่อนเลือก agent/runtime

### โครงสร้างโฟลเดอร์ที่เสนอ

```text
01_INBOX/
  item-2026-001/
    front.jpg
    back.jpg
    label.jpg
    price.txt             # ราคาจากคน เช่น 180; ถ้าไม่มีให้ตั้ง needs_price_review
    measurements.txt      # ค่าที่วัดจริง เช่น chest=40, length=25
02_DRAFT_CREATED/
03_NEEDS_REVIEW/
04_PUBLISHED/
```

ให้ย้ายโฟลเดอร์จาก Inbox เมื่อ API ยืนยันสำเร็จเท่านั้น ใช้ hash ของรูป/manifest เป็น idempotency key ป้องกัน OpenBot retry แล้วสร้างสินค้าซ้ำ

### AI output ที่อนุญาต

- ให้เสนอ `title`, `description`, `style`, `category`, สี/ทรง และ social caption ใน JSON ตาม schema ที่กำหนด
- AI ห้ามแต่งค่ารอบอก/เอว/ความยาวหรือยืนยันว่าไม่มีตำหนิจากรูป; ใช้เฉพาะ `measurements.txt`/ค่าที่พนักงานกรอก และให้คนตรวจสภาพจริง
- ราคาอ่านจาก `price.txt` หรือ rule ที่ร้านกำหนด; ไม่ใช้ราคาที่ AI คาดเดาเป็นราคาจริง
- ทุก draft เก็บ `needs_review`/เหตุผล เช่น ไม่มีราคา, ไม่เห็นป้ายไซส์, รูปไม่ครบ หรือ Vision confidence ต่ำ

### จุดเชื่อมกับ DD SHOP

- มี client utility `imageToWebp()` อยู่แล้ว: ลดด้านยาวสุด 1080 px, WebP quality 0.8; `/api/admin/products/upload` รับ WebP และอัปโหลดเข้า R2 โดยตรวจ Admin/Staff session
- API อัปโหลดรูปยังใช้ Admin/Staff session + 2FA; endpoint Draft รับ JSON ที่ validate แล้วและ R2 image URLs
- `product_status` รองรับ `draft`; ProductManager มีคิวตรวจและปุ่มเผยแพร่หลังคนตรวจ
- endpoint session ใช้กับพนักงาน; endpoint เดียวกันรองรับ AUTO MACHINE ผ่าน pairing token ที่หมดอายุ/เพิกถอนได้
- หน้า review ให้ Staff/Admin ตรวจภาพ ชื่อ สไตล์ หมวด ราคา สัดส่วน และตำหนิ; ปุ่มเผยแพร่จึงเปลี่ยน `draft` เป็น `available`
- RLS ลูกค้าต้องมองไม่เห็น Draft; เฉพาะ Staff/Admin อ่านและแก้ไขได้

### สถานะการพัฒนา MVP ในเว็บ

- เพิ่ม `draft` ใน product status และเพิ่ม `source_ingestion_key` + `draft_review_notes` พร้อมไฟล์ migration `supabase/product-drafts.sql` สำหรับฐานข้อมูลที่ใช้อยู่
- เพิ่ม `POST /api/admin/products/drafts` ตรวจ schema, จำกัดรูปให้เป็น WebP URL จาก R2, ใช้ Staff/Admin session + 2FA หรือ pairing token จากหน้า OpenBot, และใช้ ingestion key เพื่อกันสร้างซ้ำ
- หน้าจัดการสินค้ามีป้าย Draft/เหตุผลรีวิวกับปุ่มเผยแพร่ที่ถามยืนยัน; event log เก็บ draft-created/published
- `supabase/product-drafts.sql` รันใน Supabase แล้ว; ต้องรัน `supabase/openbot-admin-settings.sql` ก่อนเปิดหน้า settings/pairing
- `/admin/settings/openbot` ตั้งกติกาและออก/เพิกถอน token; `/api/openbot/v1/config` ให้ watcher โหลดค่า config
- `/api/openbot/v1/images` รับ WebP ด้วย machine pairing token, `ingestion_key`, `image_index` และคืน R2 URL แบบ retry ซ้ำได้
- คู่มือการตั้งค่า AUTO MACHINE อยู่ที่ `docs/OPENBOT-AUTO-MACHINE-GUIDE.md`; เป็น contract กลางเพราะยังต้องทราบ OpenBot runtime ก่อนทำคู่มือคลิกตาม UI
- ยังไม่ได้ติดตั้ง folder watcher เพราะต้องทราบ runtime/OpenBot ที่อยู่บนเครื่อง AUTO MACHINE ก่อน

### ขอบเขตและการตั้งค่าเครื่อง

- Token มี entropy 256 บิต แสดงครั้งเดียว เก็บใน Supabase เป็น SHA-256 hash และผูกกับ Admin ที่ออก; หมดอายุภายใน 90 วันและเพิกถอนได้
- วาง raw token เป็น local secret บน AUTO MACHINE เท่านั้น; server ใช้ `SUPABASE_SERVICE_ROLE_KEY` ที่มีอยู่ใน secret environment เพื่อเช็ก pairing และสร้าง Draft หลังตรวจ token
- Endpoint machine ทำได้เฉพาะสร้าง Draft; ไม่มีสิทธิ์ Publish, เปลี่ยนราคาเอง, แก้ออเดอร์ หรืออ่านข้อมูลลูกค้า
- เวลา/ชื่อโฟลเดอร์ในหน้า Settings เป็น config ที่ส่งให้ watcher ผ่าน API; จะเริ่มทำงานตามเวลาจริงเมื่อมี watcher ที่รองรับ config บนเครื่องเท่านั้น

### ลำดับ MVP ที่แนะนำ

1. **เสร็จแล้ว:** เพิ่มสถานะ `draft`, RLS, audit และคิว Draft ใน Admin
2. **เสร็จแล้ว:** เพิ่ม session intake และ pairing token สำหรับเครื่อง; token ไม่มีสิทธิ์ publish
3. **กำลังรอ runtime:** ทำ watcher ที่อ่าน config endpoint แล้ว watch folder → แปลงภาพ → R2 upload → Vision JSON → create draft → ย้ายไฟล์ตามผล
4. **เสร็จแล้วบางส่วน:** คนตรวจและ publish ใน `/admin/products`; ประวัติ ingestion แสดงใน `/admin/settings/openbot`
5. ค่อยเชื่อม morning brief/pack queue เวลา 11:30 ไทยเมื่อยืนยัน OpenBot runtime และ workflow ของขนส่ง/ใบปะหน้า

### หมายเหตุเรื่อง OpenBot

เอกสารแนบกล่าวถึง OpenBot แบบกว้าง ๆ; OpenBot by CopilotKit เป็นอีกหนึ่งตัวเลือกที่รองรับ custom agent/AG-UI และกำหนด tools/approval ได้ แต่ก่อนเลือกต้องดูว่าเครื่อง AUTO MACHINE ติดตั้ง OpenBot ตัวใดและรองรับ local folder watcher/API connector แบบไหน ([OpenBot Builders](https://open.bot/builders))
