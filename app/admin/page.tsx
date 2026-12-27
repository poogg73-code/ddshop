import Link from "next/link";
import { AlertTriangle, PackageCheck, PackageSearch, ShoppingBag, UserRoundCog } from "lucide-react";
import { requireAdminRole } from "@/lib/admin/auth";
import { applyFlashSale } from "./actions";
import { cleanupOldSoldProductImages } from "./orders/actions";

function StatCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof ShoppingBag }) {
  return <article className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm text-stone-500">{label}</p><Icon className="h-5 w-5 text-primary" /></div><p className="mt-3 text-3xl font-bold text-charcoal">{value}</p></article>;
}

export default async function AdminIndexPage() {
  const { supabase, role } = await requireAdminRole();
  const [allProducts, availableProducts, soldProducts, waitingSlips, waitingShipment, staleShipments, inventoryResult] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "available"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("status", "sold"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "verifying"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "paid").eq("fulfillment_status", "unfulfilled").eq("shipping_type", "standard_ship").is("merged_into_order_id", null),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("payment_status", "paid").eq("fulfillment_status", "unfulfilled").eq("shipping_type", "standard_ship").is("merged_into_order_id", null).lt("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    supabase.from("products").select("id,sku,title,style,category,status,price,created_at").order("created_at", { ascending: true }).range(0, 999),
  ]);
  const inventory = [...(inventoryResult.data ?? [])];
  if (inventory.length === 1000) {
    for (let start = 1000; ; start += 1000) {
      const { data } = await supabase.from("products").select("id,sku,title,style,category,status,price,created_at").order("created_at", { ascending: true }).range(start, start + 999);
      const page = data ?? [];
      inventory.push(...page);
      if (page.length < 1000) break;
    }
  }
  let sales = 0;
  const periodSales = { day: 0, week: 0, month: 0 };
  for (let start = 0; ; start += 1000) {
    const { data } = await supabase.from("orders").select("total_amount,created_at").eq("payment_status", "paid").range(start, start + 999);
    const page = data ?? [];
    for (const order of page) {
      const amount = Number(order.total_amount);
      const age = Date.now() - new Date(order.created_at).getTime();
      sales += amount;
      if (age <= 24 * 60 * 60 * 1000) periodSales.day += amount;
      if (age <= 7 * 24 * 60 * 60 * 1000) periodSales.week += amount;
      if (age <= 30 * 24 * 60 * 60 * 1000) periodSales.month += amount;
    }
    if (page.length < 1000) break;
  }
  const deadStockCutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const deadStock = inventory.filter((item) => item.status === "available" && new Date(item.created_at).getTime() < deadStockCutoff);
  const styles = ["korean", "japanese", "chinese"] as const;
  const categories = ["dress", "top", "skirt", "pants", "outerwear"] as const;
  const sellThrough = (items: typeof inventory) => items.length ? Math.round(items.filter((item) => item.status === "sold").length / items.length * 100) : 0;
  const stats = [
    { label: "สินค้าทั้งหมด", value: String(allProducts.count ?? 0), icon: ShoppingBag },
    { label: "สินค้าพร้อมส่ง", value: String(availableProducts.count ?? 0), icon: PackageCheck },
    { label: "สินค้าที่ขายแล้ว", value: String(soldProducts.count ?? 0), icon: PackageSearch },
    { label: "ออเดอร์รอตรวจสลิป", value: String(waitingSlips.count ?? 0), icon: ShoppingBag },
    { label: "ออเดอร์รอจัดส่ง", value: String(waitingShipment.count ?? 0), icon: PackageCheck },
    { label: "ยอดขายรวม", value: `฿${sales.toLocaleString("th-TH", { maximumFractionDigits: 2 })}`, icon: ShoppingBag },
  ];

  return <main className="min-h-screen bg-cream px-4 py-8 sm:px-8"><div className="mx-auto max-w-6xl"><header className="mb-7"><p className="text-sm text-stone-500">DD SHOP / หลังบ้าน</p><h1 className="text-3xl font-bold text-charcoal">ภาพรวมร้าน</h1><p className="mt-1 text-sm text-stone-500">สรุปสถานะสินค้าและออเดอร์ปัจจุบัน</p></header>
    {((waitingSlips.count ?? 0) > 0 || (staleShipments.count ?? 0) > 0) && <aside role="alert" className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" /><div><p className="font-semibold">มีออเดอร์ที่ต้องติดตาม</p><p className="text-sm">รอตรวจสลิป {waitingSlips.count ?? 0} รายการ · ค้างจัดส่งเกิน 24 ชั่วโมง {staleShipments.count ?? 0} รายการ</p></div></aside>}
    <section aria-label="สรุปภาพรวม" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{stats.map((stat) => <StatCard key={stat.label} {...stat} />)}</section>
    <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">ยอดขายตามช่วงเวลา</h2><div className="grid gap-3 sm:grid-cols-3">{([["24 ชั่วโมง", periodSales.day], ["7 วัน", periodSales.week], ["30 วัน", periodSales.month]] as const).map(([label, amount]) => <article key={label} className="rounded-xl border bg-white p-4"><p className="text-sm text-stone-500">{label}</p><p className="mt-1 text-xl font-bold">฿{amount.toLocaleString("th-TH", { maximumFractionDigits: 2 })}</p></article>)}</div></section>
    <section className="mt-8 grid gap-6 lg:grid-cols-2"><div className="rounded-2xl border bg-white p-5"><h2 className="mb-3 text-lg font-semibold">อัตราการขายออกตามสไตล์</h2><div className="space-y-3">{styles.map((style) => { const items = inventory.filter((item) => item.style === style); return <div key={style} className="flex justify-between border-b pb-2 text-sm"><span>{style} · ขาย {items.filter((item) => item.status === "sold").length}/{items.length}</span><strong>{sellThrough(items)}%</strong></div>; })}</div></div><div className="rounded-2xl border bg-white p-5"><h2 className="mb-3 text-lg font-semibold">อัตราการขายออกตามหมวดหมู่</h2><div className="space-y-3">{categories.map((category) => { const items = inventory.filter((item) => item.category === category); return <div key={category} className="flex justify-between border-b pb-2 text-sm"><span>{category} · ขาย {items.filter((item) => item.status === "sold").length}/{items.length}</span><strong>{sellThrough(items)}%</strong></div>; })}</div></div></section>
    <section className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/60 p-5"><div className="mb-4 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Dead Stock Alert</h2><p className="text-sm text-stone-600">สินค้าพร้อมขายที่ลงเกิน 30 วัน ({deadStock.length})</p></div>{role === "admin" && <form action={cleanupOldSoldProductImages}><button className="rounded-xl border border-rose-300 bg-white px-4 py-2 text-sm font-medium text-rose-700">ล้างรูปภาพขยะบน R2</button></form>}</div>{deadStock.length ? <div className="space-y-2">{deadStock.slice(0, 20).map((product) => <div key={product.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-white p-3"><div><p className="font-medium">{product.title}</p><p className="text-xs text-stone-500">{product.sku} · {product.style} / {product.category} · ฿{Number(product.price).toLocaleString("th-TH")}</p></div><form action={applyFlashSale}><input type="hidden" name="product_id" value={product.id} /><button className="rounded-lg bg-primary px-3 py-2 text-xs font-medium text-white">ลดราคาด่วน 15%</button></form></div>)}</div> : <p className="text-sm text-stone-600">ยังไม่มีสินค้าค้างสต็อกเกิน 30 วัน</p>}</section>
    <section className="mt-8"><h2 className="mb-3 text-lg font-semibold">ทางลัด</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Link href="/admin/products" className="rounded-2xl bg-primary p-5 text-lg font-semibold text-white shadow-sm hover:bg-rose-600">จัดการสินค้า →</Link><Link href="/admin/orders" className="rounded-2xl bg-charcoal p-5 text-lg font-semibold text-white shadow-sm hover:bg-stone-700">จัดการออเดอร์ →</Link>{role === "admin" && <Link href="/admin/staff" className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white p-5 text-lg font-semibold text-charcoal shadow-sm hover:bg-stone-50"><UserRoundCog className="h-5 w-5 text-primary" />จัดการพนักงาน →</Link>}</div></section>
  </div></main>;
}
