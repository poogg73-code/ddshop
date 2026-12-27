"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function Setup2FAPage() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function initEnroll() {
      const supabase = createClient();

      const { data: factorsData, error: listError } =
        await supabase.auth.mfa.listFactors();

      if (!active) return;

      if (listError) {
        setErrorMessage("ไม่สามารถตรวจสอบสถานะ 2FA ได้ กรุณารีเฟรชหน้า");
        setIsInitializing(false);
        return;
      }

      const verifiedTotp = factorsData?.totp?.find(
        (f) => f.status === "verified",
      );
      if (verifiedTotp) {
        router.replace("/admin/verify-2fa");
        return;
      }

      // Remove any stale unverified TOTP factors before enrolling a fresh one
      const unverifiedTotp =
        factorsData?.totp?.filter((f) => f.status !== "verified") ?? [];
      for (const factor of unverifiedTotp) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "DD SHOP Authenticator",
      });

      if (!active) return;

      if (error || !data) {
        setErrorMessage("ไม่สามารถสร้างรหัส QR สำหรับ 2FA ได้ กรุณาลองใหม่");
        setIsInitializing(false);
        return;
      }

      setFactorId(data.id);
      setQrCode(data.totp.qr_code);
      setSecret(data.totp.secret);
      setIsInitializing(false);
    }

    initEnroll();
    return () => {
      active = false;
    };
  }, [router]);

  async function handleCopySecret() {
    if (!secret) return;
    await navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId || code.trim().length !== 6) {
      setErrorMessage("กรุณากรอกรหัส 6 หลักให้ครบถ้วน");
      return;
    }

    setIsVerifying(true);
    setErrorMessage(null);

    const supabase = createClient();
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: code.trim(),
    });

    if (error) {
      setErrorMessage("รหัสไม่ถูกต้องหรือหมดอายุ กรุณาตรวจสอบแอป Authenticator แล้วลองใหม่");
      setIsVerifying(false);
      return;
    }

    router.replace("/admin");
    router.refresh();
  }

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <main className="min-h-screen bg-cream flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-card rounded-2xl border border-stone-200/80 shadow-sm p-6 sm:p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-badge-kr-bg text-badge-kr-text text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            Mandatory 2FA Setup
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-charcoal cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            ออกจากระบบ
          </button>
        </div>

        <h1 className="text-xl font-bold text-charcoal mb-1">
          ตั้งค่าการยืนยันตัวตน 2 ชั้น (2FA)
        </h1>
        <p className="text-sm text-stone-500 mb-6">
          สแกน QR Code ด้วย Google Authenticator หรือแอป TOTP แล้วกรอกรหัส 6 หลักเพื่อเปิดใช้งาน
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        {isInitializing ? (
          <div className="flex flex-col items-center justify-center py-12 gap-3 text-stone-500 text-sm">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
            กำลังสร้าง QR Code...
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-5">
            {qrCode && (
              <div className="flex flex-col items-center bg-cream rounded-2xl p-5 border border-stone-200/70">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrCode}
                  alt="QR Code สำหรับตั้งค่า 2FA"
                  className="w-44 h-44 rounded-xl bg-white p-2 border border-stone-200"
                />
                {secret && (
                  <div className="mt-4 w-full">
                    <p className="text-xs text-stone-500 text-center mb-1.5">
                      หรือกรอกรหัส Secret ด้วยตนเอง
                    </p>
                    <div className="flex items-center justify-between gap-2 bg-white border border-stone-200 rounded-xl px-3 py-2">
                      <code className="text-xs font-mono text-charcoal break-all">
                        {secret}
                      </code>
                      <button
                        type="button"
                        onClick={handleCopySecret}
                        className="shrink-0 p-1.5 rounded-lg hover:bg-stone-100 text-stone-600 cursor-pointer"
                        title="คัดลอก Secret"
                      >
                        {copied ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="totp-code"
                className="block text-sm font-medium text-charcoal mb-1.5"
              >
                รหัสยืนยัน 6 หลัก
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="totp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="000000"
                  className="w-full rounded-xl border border-stone-300 bg-white pl-10 pr-4 py-3 text-center text-lg tracking-[0.35em] font-semibold text-charcoal focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isVerifying || code.length !== 6}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-rose-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium py-3 px-4 transition-colors cursor-pointer"
            >
              {isVerifying && <Loader2 className="w-4 h-4 animate-spin" />}
              {isVerifying ? "กำลังตรวจสอบ..." : "ยืนยันและเข้าสู่ระบบหลังบ้าน"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
