"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  LogOut,
  MapPin,
  ShieldCheck,
  User,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Profile, ShippingAddress } from "@/types/database";

interface ProfileFormProps {
  profile: Profile;
}

const EMPTY_ADDRESS: ShippingAddress = {
  recipient_name: "",
  phone: "",
  address_line: "",
  subdistrict: "",
  district: "",
  province: "",
  postal_code: "",
};

export default function ProfileForm({ profile }: ProfileFormProps) {
  const router = useRouter();
  const initialAddress = profile.default_address ?? EMPTY_ADDRESS;

  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [address, setAddress] = useState<ShippingAddress>({
    recipient_name: initialAddress.recipient_name || profile.full_name || "",
    phone: initialAddress.phone || profile.phone || "",
    address_line: initialAddress.address_line || "",
    subdistrict: initialAddress.subdistrict || "",
    district: initialAddress.district || "",
    province: initialAddress.province || "",
    postal_code: initialAddress.postal_code || "",
  });

  const [isSaving, setIsSaving] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function updateAddressField(field: keyof ShippingAddress, value: string) {
    setAddress((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setSavedMessage(null);
    setErrorMessage(null);

    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
        default_address: {
          recipient_name: address.recipient_name.trim(),
          phone: address.phone.trim(),
          address_line: address.address_line.trim(),
          subdistrict: address.subdistrict.trim(),
          district: address.district.trim(),
          province: address.province.trim(),
          postal_code: address.postal_code.trim(),
        },
      })
      .eq("id", profile.id);

    setIsSaving(false);

    if (error) {
      setErrorMessage("บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      return;
    }

    setSavedMessage("บันทึกข้อมูลโปรไฟล์และที่อยู่จัดส่งหลักเรียบร้อยแล้ว");
    router.refresh();
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const isStaffOrAdmin = profile.role === "admin" || profile.role === "staff";

  return (
    <main className="min-h-screen bg-cream px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <div><p className="mb-2 text-[9px] uppercase tracking-[.24em] text-stone-500">YOUR DD SHOP ACCOUNT</p><h1 className="font-display text-4xl font-medium tracking-[-.05em] text-charcoal">โปรไฟล์ของคุณ</h1></div>
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-charcoal transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับหน้าร้าน
          </Link>

          <div className="flex items-center gap-3">
            {isStaffOrAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-charcoal transition hover:bg-stone-50"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                หลังบ้าน (Admin)
              </Link>
            )}
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-600 hover:text-charcoal cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออกจากระบบ
            </button>
          </div>
        </div>

        <section className="rounded-[1.5rem] border border-stone-200/70 bg-white/80 p-6 sm:p-8">
          <div className="flex items-center gap-3 pb-6 border-b border-stone-100">
            <div className="w-11 h-11 rounded-full bg-badge-kr-bg text-badge-kr-text flex items-center justify-center">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-medium text-charcoal">โปรไฟล์ของฉัน</h2>
              <p className="text-sm text-stone-500">{profile.email}</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-6">
            {savedMessage && (
              <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{savedMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700"
              >
                {errorMessage}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="full_name"
                  className="block text-sm font-medium text-charcoal mb-1.5"
                >
                  ชื่อ-นามสกุล
                </label>
                <input
                  id="full_name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="ชื่อ-นามสกุล"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
              <div>
                <label
                  htmlFor="phone"
                  className="block text-sm font-medium text-charcoal mb-1.5"
                >
                  เบอร์โทรศัพท์
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812345678"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-stone-100 space-y-4">
              <div className="flex items-center gap-2 text-charcoal font-semibold text-base">
                <MapPin className="w-4 h-4 text-primary" />
                <h2>ที่อยู่จัดส่งหลัก (Default Address)</h2>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="recipient_name"
                    className="block text-sm font-medium text-charcoal mb-1.5"
                  >
                    ชื่อผู้รับ
                  </label>
                  <input
                    id="recipient_name"
                    type="text"
                    required
                    value={address.recipient_name}
                    onChange={(e) =>
                      updateAddressField("recipient_name", e.target.value)
                    }
                    placeholder="ชื่อ-นามสกุลผู้รับ"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>

                <div>
                  <label
                    htmlFor="recipient_phone"
                    className="block text-sm font-medium text-charcoal mb-1.5"
                  >
                    เบอร์โทรผู้รับ
                  </label>
                  <input
                    id="recipient_phone"
                    type="tel"
                    required
                    value={address.phone}
                    onChange={(e) =>
                      updateAddressField("phone", e.target.value)
                    }
                    placeholder="0812345678"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="address_line"
                  className="block text-sm font-medium text-charcoal mb-1.5"
                >
                  บ้านเลขที่ / หมู่บ้าน / ซอย / ถนน
                </label>
                <textarea
                  id="address_line"
                  rows={2}
                  required
                  value={address.address_line}
                  onChange={(e) =>
                    updateAddressField("address_line", e.target.value)
                  }
                  placeholder="เช่น 123/45 ซอยสุขุมวิท 101..."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="subdistrict"
                    className="block text-sm font-medium text-charcoal mb-1.5"
                  >
                    แขวง / ตำบล
                  </label>
                  <input
                    id="subdistrict"
                    type="text"
                    required
                    value={address.subdistrict}
                    onChange={(e) =>
                      updateAddressField("subdistrict", e.target.value)
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>

                <div>
                  <label
                    htmlFor="district"
                    className="block text-sm font-medium text-charcoal mb-1.5"
                  >
                    เขต / อำเภอ
                  </label>
                  <input
                    id="district"
                    type="text"
                    required
                    value={address.district}
                    onChange={(e) =>
                      updateAddressField("district", e.target.value)
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>

                <div>
                  <label
                    htmlFor="province"
                    className="block text-sm font-medium text-charcoal mb-1.5"
                  >
                    จังหวัด
                  </label>
                  <input
                    id="province"
                    type="text"
                    required
                    value={address.province}
                    onChange={(e) =>
                      updateAddressField("province", e.target.value)
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>

                <div>
                  <label
                    htmlFor="postal_code"
                    className="block text-sm font-medium text-charcoal mb-1.5"
                  >
                    รหัสไปรษณีย์
                  </label>
                  <input
                    id="postal_code"
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    required
                    value={address.postal_code}
                    onChange={(e) =>
                      updateAddressField(
                        "postal_code",
                        e.target.value.replace(/\D/g, ""),
                      )
                    }
                    placeholder="10260"
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-charcoal px-6 py-3 font-medium text-white transition-colors hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                {isSaving ? "กำลังบันทึก..." : "บันทึกข้อมูล"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
