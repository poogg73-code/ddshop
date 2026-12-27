import { Suspense } from "react";
import Link from "next/link";
import { requireAdminRole } from "@/lib/admin/auth";
import { ProductManager } from "./product-manager";

async function AdminProductsContent() {
  const { supabase, role } = await requireAdminRole();
  const { data, error } = await supabase.from("products").select("*").order("created_at", { ascending: false });

  return (
    <main className="min-h-screen bg-cream px-4 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-sm text-stone-500">DD SHOP / หลังบ้าน</p><h1 className="text-3xl font-bold">จัดการสินค้า</h1></div>
          <nav className="flex gap-3 text-sm">
            <Link className="rounded-lg border px-4 py-2" href="/admin">แดชบอร์ด</Link>
            {role === "admin" && <Link className="rounded-lg border px-4 py-2" href="/admin/staff">จัดการพนักงาน</Link>}
          </nav>
        </header>
        {error ? <p role="alert" className="mb-5 rounded-xl bg-rose-50 p-4 text-rose-700">โหลดสินค้าไม่สำเร็จ</p> : null}
        <ProductManager products={data ?? []} />
      </div>
    </main>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-cream p-8 text-sm text-stone-500">กำลังโหลด...</main>}>
      <AdminProductsContent />
    </Suspense>
  );
}
