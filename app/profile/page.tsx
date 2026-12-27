import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";
import ProfileForm from "./ProfileForm";

async function ProfileContent() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/profile");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  const fallbackProfile: Profile = profile ?? {
    id: user.id,
    email: user.email ?? null,
    full_name:
      (user.user_metadata?.full_name as string | undefined) ??
      (user.user_metadata?.name as string | undefined) ??
      null,
    phone: null,
    role: "customer",
    is_active: true,
    default_address: null,
    updated_at: new Date().toISOString(),
  };

  return <ProfileForm profile={fallbackProfile} />;
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-cream p-8 text-sm text-stone-500">กำลังโหลดโปรไฟล์...</main>}>
      <ProfileContent />
    </Suspense>
  );
}
