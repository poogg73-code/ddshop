"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

function Verify2FAContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const nextParam = searchParams.get("next");
  const nextPath =
    nextParam && nextParam.startsWith("/admin") && !nextParam.startsWith("//")
      ? nextParam
      : "/admin";

  useEffect(() => {
    let active = true;

    async function loadFactor() {
      const supabase = createClient();
      const { data, error } = await supabase.auth.mfa.listFactors();

      if (!active) return;

      if (error) {
        setErrorMessage("ไม่สามารถตรวจสอบข้อมูล 2FA ได้");
        setIsLoading(false);
        return;
      }

      const verifiedTotp = data?.totp?.find((f) => f.status === "verified");
      if (!verifiedTotp) {
        router.replace("/admin/setup-2fa");
        return;
      }

      setFactorId(verifiedTotp.id);
      setIsLoading(false);
    }

    loadFactor();
    return () => {
      active = false;
    };
  }, [router]);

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
      setErrorMessage("รหัส 6 หลักไม่ถูกต้องหรือหมดอายุ กรุณาลองใหม่อีกครั้ง");
      setIsVerifying(false);
      return;
    }

    router.replace(nextPath);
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
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-badge-cond-bg text-badge-cond-text text-xs font-medium">
            <ShieldCheck className="w-3.5 h-3.5" />
            AAL2 Verification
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
          ยืนยันรหัส 2FA
        </h1>
        <p className="text-sm text-stone-500 mb-6">
          กรอกรหัส 6 หลักจากแอป Authenticator เพื่อเข้าสู่ระบบจัดการร้านค้า
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700"
          >
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center py-10 text-stone-500 text-sm gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
            กำลังโหลด...
          </div>
        ) : (
          <form onSubmit={handleVerify} className="space-y-5">
            <div>
              <label
                htmlFor="verify-totp-code"
                className="block text-sm font-medium text-charcoal mb-1.5"
              >
                รหัสจากแอป Authenticator
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="verify-totp-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  autoFocus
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
              {isVerifying ? "กำลังยืนยัน..." : "ยืนยันรหัส 6 หลัก"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function Verify2FAPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-cream flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </main>
      }
    >
      <Verify2FAContent />
    </Suspense>
  );
}
