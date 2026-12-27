import type { ReactNode } from "react";
import { createClient } from "@/lib/supabase/server";
import { AdminNavbar } from "./AdminNavbar";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = user
    ? await supabase.from("profiles").select("role,is_active").eq("id", user.id).maybeSingle()
    : { data: null };
  const role = profile?.is_active && (profile.role === "admin" || profile.role === "staff") ? profile.role : null;

  return <><AdminNavbar role={role} />{children}</>;
}
