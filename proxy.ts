import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database, Profile } from "@/types/database";

const ADMIN_SETUP_2FA_PATH = "/admin/setup-2fa";
const ADMIN_VERIFY_2FA_PATH = "/admin/verify-2fa";

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const { pathname } = request.nextUrl;
  const isAdminPage = pathname.startsWith("/admin");
  const isAdminApi = pathname.startsWith("/api/admin");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    if (isAdminApi) {
      return NextResponse.json(
        { error: "Supabase environment variables are not configured" },
        { status: 503 },
      );
    }
    if (isAdminPage) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("error", "unauthorized");
      return NextResponse.redirect(loginUrl);
    }
    return supabaseResponse;
  }

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch {
    user = null;
  }

  if (!isAdminPage && !isAdminApi) {
    return supabaseResponse;
  }

  if (!user) {
    if (isAdminApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single<Pick<Profile, "role" | "is_active">>();

  if (profileError || !profile) {
    if (isAdminApi) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/login";
    homeUrl.searchParams.set("error", "unauthorized");
    return NextResponse.redirect(homeUrl);
  }

  if (profile.is_active !== true) {
    if (isAdminApi) {
      return NextResponse.json({ error: "Account inactive" }, { status: 403 });
    }
    const inactiveUrl = request.nextUrl.clone();
    inactiveUrl.pathname = "/login";
    inactiveUrl.searchParams.set("error", "inactive");
    return NextResponse.redirect(inactiveUrl);
  }

  const isPrivilegedRole =
    profile.role === "admin" || profile.role === "staff";

  if (!isPrivilegedRole) {
    if (isAdminApi) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const unauthorizedUrl = request.nextUrl.clone();
    unauthorizedUrl.pathname = "/";
    return NextResponse.redirect(unauthorizedUrl);
  }

  // Mandatory 2FA (Supabase MFA TOTP AAL2) for admin & staff
  const [{ data: aalData }, { data: factorsData }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);

  const hasVerifiedTotp = Boolean(
    factorsData?.totp?.some((factor) => factor.status === "verified"),
  );
  const currentLevel = aalData?.currentLevel ?? "aal1";

  if (isAdminApi) {
    if (!hasVerifiedTotp || currentLevel !== "aal2") {
      return NextResponse.json(
        { error: "2FA (AAL2) required" },
        { status: 403 },
      );
    }
    return supabaseResponse;
  }

  const isSetupRoute = pathname.startsWith(ADMIN_SETUP_2FA_PATH);
  const isVerifyRoute = pathname.startsWith(ADMIN_VERIFY_2FA_PATH);

  if (!hasVerifiedTotp) {
    if (!isSetupRoute) {
      const setupUrl = request.nextUrl.clone();
      setupUrl.pathname = ADMIN_SETUP_2FA_PATH;
      return NextResponse.redirect(setupUrl);
    }
    return supabaseResponse;
  }

  if (currentLevel !== "aal2") {
    if (!isVerifyRoute) {
      const verifyUrl = request.nextUrl.clone();
      verifyUrl.pathname = ADMIN_VERIFY_2FA_PATH;
      verifyUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(verifyUrl);
    }
    return supabaseResponse;
  }

  // Already AAL2: prevent staying on verify-2fa
  if (isVerifyRoute) {
    const adminUrl = request.nextUrl.clone();
    adminUrl.pathname = "/admin";
    adminUrl.search = "";
    return NextResponse.redirect(adminUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
