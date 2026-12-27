# Project Blueprint: ร้านค้าออนไลน์เสื้อผ้าแฟชั่นมือสอง (`ddshop.qd-service.app`)

## 1. Infrastructure & $0 Budget
* **Storefront:** `ddshop.qd-service.app` (Next.js App Router, TypeScript, Tailwind CSS, `lucide-react`) Deploy บน Cloudflare Pages ฟรี
* **Image Storage:** Cloudflare R2 (`https://qd-service.app`) เก็บรูปสินค้า (แปลงเป็น `.webp` กว้างสูงสุด `1080px` บนเบราว์เซอร์ก่อนอัปโหลด) + Supabase Storage (Private Bucket) เก็บสลิปโอนเงิน
* **Database & Auth:** Supabase (PostgreSQL, Google OAuth, Supabase MFA TOTP 2FA)

## 2. UI/UX & Adaptive Responsive Design System
* **Theme:** Korean & Japanese Editorial Boutique (น่ารัก ละมุน มินิมอล)
* **Color Palette:**
  * พื้นหลังหลัก: `#FAF8F5` (Warm Cream) | การ์ดสินค้า: `#FFFFFF` ขอบมน `rounded-2xl`
  * ปุ่มหลัก/Accent: `#F43F5E` (Soft Rose) | ตัวอักษรหลัก: `#292524` (Warm Charcoal)
  * **ป้ายราคาเอกลักษณ์ (Yellow Price Tag):** พื้น `#FACC15` ตัวอักษร `#1C1917` ตัวหนา
  * **ป้ายสไตล์พาสเทล:** เกาหลี `#FCE7F3`/`#BE185D` | ญี่ปุ่น `#DCFCE7`/`#15803D` | จีน `#FFEDD5`/`#C2410C` | สภาพสินค้า `#E0F2FE`/`#0369A1`
* **Typography:** Google Fonts `Prompt` + `Plus Jakarta Sans`
* **Adaptive Layout:**
  * **Mobile (`<640px`):** `grid-cols-2`, Filter แบบ Bottom Sheet, Sticky Bottom Nav & Action Bar
  * **Tablet (`640px-1024px`):** `md:grid-cols-3`, ปุ่มหลังบ้าน Touch-Friendly
  * **Desktop (`>1024px`):** `lg:grid-cols-4 xl:grid-cols-5` (`max-w-7xl`), Fixed Left Sidebar Filter, หน้าสินค้า Split 2 Columns

## 3. Security: RBAC & Mandatory 2FA (Admin & Staff)
* **Roles:** `customer` (หน้าร้าน/โปรไฟล์), `staff` (ลงสินค้า, อัปโหลดรูป, พิมพ์ใบปะหน้า, กรอก Tracking), `admin` (ทุกสิทธิ์ + จัดการสิทธิ์พนักงาน + ลบรูปเก่าเกิน 30 วัน)
* **2FA (Supabase MFA TOTP):** บังคับผู้ใช้ที่มี `role` เป็น `admin` หรือ `staff` ต้องผ่านระดับ **AAL2** ก่อนเข้า `/admin/*` (หากยังไม่ผูกแอป Authenticator ให้ส่งไป `/admin/setup-2fa` หากยังไม่กรอกรหัสในรอบนี้ให้ส่งไป `/admin/verify-2fa`)

## 4. Database Schema (Supabase PostgreSQL)
* **`profiles`:** `id` (UUID PK), `email`, `full_name`, `phone`, `role` (`'customer'|'staff'|'admin'`), `is_active` (bool), `default_address` (JSONB: `{recipient_name, phone, address_line, subdistrict, district, province, postal_code}`), `updated_at`
* **`products`:** `id` (UUID PK), `sku` (Unique เช่น `KR-001`), `title`, `description`, `style` (`'korean'|'japanese'|'chinese'`), `category` (`'dress'|'top'|'skirt'|'pants'|'outerwear'`), `size_label` (`'F'|'S'|'M'|'L'|'XL'`), `chest_inch` (numeric), `waist_inch` (numeric), `length_inch` (numeric), `condition_badge`, `price` (int), `images` (text[]), `status` (`'available'|'reserved'|'sold'`), `reserved_by` (UUID), `reserved_until` (timestamptz), `created_by` (UUID), `created_at`
* **`orders`:** `id` (UUID PK), `order_number` (Unique), `user_id` (UUID), `total_amount` (int), `shipping_fee` (int), `shipping_type` (`'standard_ship'|'hold_for_merge'`), `merged_into_order_id` (UUID), `shipping_address` (JSONB), `payment_status` (`'pending'|'verifying'|'paid'|'expired'|'cancelled'`), `slip_url`, `slip_ref` (Unique), `fulfillment_status` (`'unfulfilled'|'packed'|'shipped'`), `tracking_number`, `processed_by` (UUID), `created_at`
* **`order_items`:** `id` (UUID PK), `order_id` (UUID), `product_id` (UUID Unique), `price_at_purchase` (int)
* **`admin_audit_logs`:** `id` (UUID PK), `actor_id` (UUID), `action`, `target_id`, `details` (JSONB), `created_at`

## 5. Core Features
1. **Storefront & Dynamic Social Share (`/p/[sku]`):** กรองไซส์/สไตล์/รอบอกแบบ Real-time, `next/og` (`ImageResponse`) สร้างภาพป้ายราคาเหลือง `#FACC15` ขนาด `1200x630px` สำหรับ LINE/FB/X และปุ่มดาวน์โหลดภาพป้ายเหลือง `1080x1350px` สำหรับ IG Story
2. **Cart, Hold-Stock 15 Mins & Auto-Merge:** ล็อกสินค้า 15 นาทีเมื่อกดสั่งซื้อ, รองรับ **"ฝากรวมบิล (ค่าส่ง 0 บาท)"** เพื่อรวบส่งกล่องเดียวในรอบถัดไป
3. **Payment & Slip Verify:** สร้าง QR PromptPay ตามยอดบิล + อัปโหลดสลิปขึ้น Supabase Storage + ตรวจสลิปและกันสลิปซ้ำ (`slip_ref`) แล้วตัดสต็อกเป็น `sold` ทันที
4. **Admin & Staff Dashboard:** ลงสินค้าไว + ปุ่ม Duplicate + ย่อรูป WebP อัปโหลด R2, รวมบิลฝากส่งอัตโนมัติ, พิมพ์ใบปะหน้า 100x150mm, และปุ่มลบรูปมุมย่อยสินค้าที่ขายเกิน 30 วัน (เฉพาะ `admin`)

## 6. AI Agent Protocol (Token-Saving Rules)
* อ่านเฉพาะไฟล์ที่สั่งและ `STATE.md` ห้ามสแกนทั้งโปรเจกต์
* แก้เฉพาะไฟล์ในขอบเขตที่ได้รับมอบหมาย ตอบกลับแบบ Diff-Only กระชับ
* สรุปงาน 3 บรรทัดลง `STATE.md` ทุกครั้งที่จบงาน
