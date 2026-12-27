import Link from "next/link";
import { PackageCheck, PackageSearch, ShoppingBag, UserRoundCog } from "lucide-react";
import { requireAdminRole } from "@/lib/admin/auth";

function StatCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof ShoppingBag }) {
  return <article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm text-stone-500">{label}</p><Icon className="h-5 w-5 text-primary" /></div><p className="mt-3 text-3xl font-bold text-charcoal">{value}</p></article>;
}

export default async function AdminIndexPage() {
  const { supabase, role } = await requireAdminRole();
  const [allProducts, availableProducts, soldProducts, waitingSlips, waitingShipment] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "available"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "sold"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "verifying"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "paid").eq("fulfillment_status", "unfulfilled"),
  ]);
  let sales = 0;
  let start = 0;
  const pageSize = 1000;
  while (true) {
    const { data } = await supabase.from("orders").select("total_amount").eq("payment_status", "paid").range(start, start + pageSize - 1);
    const page = data ?? [];
    sales += page.reduce((sum, order) => sum + Number(order.total_amount), 0);
    if (page.length < pageSize) break;
    start += pageSize;
  }
  const stats = [
    { label: "สินค้าทั้งหมด", value: String(allProducts.count ?? 0), icon: ShoppingBag },
    { label: "สินค้าพร้อมส่ง", value: String(availableProducts.count ?? 0), icon: PackageCheck },
    { label: "สินค้าที่ขายแล้ว", value: String(soldProducts.count ?? 0), icon: PackageSearch },
    { label: "ออเดอร์รอตรวจสลิป", value: String(waitingSlips.count ?? 0), icon: ShoppingBag },
    { label: "ออเดอร์รอจัดส่ง", value: String(waitingShipment.count ?? 0), icon: PackageCheck },
    { label: "ยอดขายรวม", value: `฿${sales.toLocaleString("th-TH", { maximumFractionDigits: 2 })}`, icon: ShoppingBag },
  ];

  return <main className="min-h-screen bg-cream px-4 py-8 sm:px-8"><div className="mx-auto max-w-6xl"><header className="mb-7"><p className="text-sm text-stone-500">DD SHOP / หลังบ้าน</p><h1 className="text-3xl font-bold text-charcoal">ภาพรวมร้าน</h1><p className="mt-1 text-sm text-stone-500">สรุปสถานะสินค้าและออเดอร์ปัจจุบัน</p></header>
    <section aria-label="สรุปภาพรวม" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{stats.map((stat) => <StatCard key={stat.label} {...stat} />)}</section>
    <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">ทางลัด</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Link href="/admin/products" className="rounded-2xl bg-primary p-5 text-lg font-semibold text-white shadow-sm hover:bg-rose-600">จัดการสินค้า →</Link><Link href="/admin/orders" className="rounded-2xl bg-charcoal p-5 text-lg font-semibold text-white shadow-sm hover:bg-stone-700">จัดการออเดอร์ →</Link>{role === "admin" && <Link href="/admin/staff" className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white p-5 text-lg font-semibold text-charcoal shadow-sm hover:bg-stone-50"><UserRoundCog className="h-5 w-5 text-primary" />จัดการพนักงาน →</Link>}</div></section>
  </div></main>;
}
