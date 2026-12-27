import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function requireAdminRole(allowed: Array<"admin" | "staff"> = ["admin", "staff"]) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/products");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role,is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.is_active || !allowed.includes(profile.role as "admin" | "staff")) {
    redirect("/");
  }

  const [{ data: aal }, { data: factors }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);
  if (aal?.currentLevel !== "aal2" || !factors?.totp?.some((factor) => factor.status === "verified")) {
    redirect("/admin/verify-2fa");
  }
  return { supabase, user, role: profile.role };
}
