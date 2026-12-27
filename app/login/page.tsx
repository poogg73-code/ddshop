"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: "ไม่สามารถเข้าสู่ระบบด้วย Google ได้ กรุณาลองใหม่อีกครั้ง",
  unauthorized: "บัญชีของคุณไม่มีสิทธิ์เข้าถึงส่วนจัดการร้านค้า",
  inactive: "บัญชีของคุณถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
};

function LoginContent() {
  const searchParams = useSearchParams();
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const nextParam = searchParams.get("next");
  const nextPath =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : "/";
  const urlError = searchParams.get("error");
  const displayedError =
    errorMessage ?? (urlError ? ERROR_MESSAGES[urlError] ?? "เกิดข้อผิดพลาดในการเข้าสู่ระบบ" : null);

  async function handleGoogleLogin() {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const supabase = createClient();
      const callbackUrl = new URL("/auth/callback", window.location.origin);
      if (nextPath !== "/") {
        callbackUrl.searchParams.set("next", nextPath);
      }

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: callbackUrl.toString(),
          queryParams: {
            access_type: "offline",
            prompt: "select_account",
          },
        },
      });

      if (error) {
        setErrorMessage("ไม่สามารถเชื่อมต่อ Google OAuth ได้ กรุณาลองใหม่");
        setIsLoading(false);
      }
    } catch {
      setErrorMessage("เกิดข้อผิดพลาดในการเชื่อมต่อ กรุณาลองใหม่อีกครั้ง");
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-cream flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md bg-card rounded-2xl border border-stone-200/80 shadow-sm p-6 sm:p-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-charcoal transition-colors mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          กลับหน้าร้าน
        </Link>

        <div className="space-y-2 mb-8">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-badge-kr-bg text-badge-kr-text text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5" />
            DD SHOP Boutique
          </div>
          <h1 className="text-2xl font-bold text-charcoal tracking-tight">
            เข้าสู่ระบบ
          </h1>
          <p className="text-sm text-stone-500 leading-relaxed">
            เข้าสู่ระบบด้วยบัญชี Google เพื่อสั่งซื้อสินค้า เช็กสถานะพัสดุ หรือเข้าจัดการร้านค้า
          </p>
        </div>

        {displayedError && (
          <div
            role="alert"
            className="mb-6 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700"
          >
            {displayedError}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={isLoading}
          className="w-full flex items-center justify-center gap-3 rounded-xl bg-charcoal hover:bg-stone-800 disabled:opacity-60 disabled:cursor-not-allowed text-white font-medium py-3.5 px-4 transition-colors cursor-pointer"
        >
          {isLoading ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5.04c1.94 0 3.68.67 5.05 1.97l3.77-3.77C18.52 1.12 15.54 0 12 0 7.31 0 3.26 2.69 1.28 6.6l4.4 3.41C6.72 6.91 9.15 5.04 12 5.04z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.52-1.14 2.82-2.4 3.68l3.88 3.01c2.26-2.09 3.54-5.17 3.54-8.93z"
              />
              <path
                fill="#FBBC05"
                d="M5.68 14.99A7.19 7.19 0 0 1 5.3 12c0-1.04.18-2.04.38-2.99L1.28 5.6A11.97 11.97 0 0 0 0 12c0 1.94.46 3.77 1.28 5.4l4.4-2.41z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.07 7.94-2.91l-3.88-3.01c-1.07.72-2.45 1.16-4.06 1.16-2.85 0-5.28-1.87-6.32-4.47l-4.4 3.41C3.26 21.31 7.31 24 12 24z"
              />
            </svg>
          )}
          <span>{isLoading ? "กำลังพาไปหน้า Google..." : "ดำเนินการต่อด้วย Google"}</span>
        </button>

        <div className="mt-6 pt-5 border-t border-stone-100 flex items-start gap-2.5 text-xs text-stone-500">
          <ShieldCheck className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <p>
            สำหรับแอดมินและพนักงาน ระบบจะบังคับยืนยันตัวตน 2 ชั้น (2FA) เพิ่มเติมก่อนเข้าหน้าจัดการร้านค้า
          </p>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-cream flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </main>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
