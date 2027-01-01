"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown, ArrowRight, ArrowUpRight, Check, Home, Search, ShieldCheck,
  ShoppingBag, SlidersHorizontal, Sparkles, UserRound, X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { readCart } from "@/lib/cart";
import { CATEGORY_LABELS, SIZE_OPTIONS, STATUS_META, STYLE_META, formatPrice } from "@/lib/product-labels";
import type { Product, ProductCategory, ProductSizeLabel, ProductStyle, StoreSettings, UserRole } from "@/types/database";

interface StorefrontCatalogProps { initialProducts: Product[]; settings: StoreSettings | null }
const CHEST_RANGES = [
  { id: "all", label: "ทุกรอบอก" }, { id: "le34", label: "อก ≤ 34\"" },
  { id: "35-38", label: "อก 35\" – 38\"" }, { id: "39-42", label: "อก 39\" – 42\"" },
  { id: "ge43", label: "อก 43\" ขึ้นไป" },
] as const;
type ChestRangeId = (typeof CHEST_RANGES)[number]["id"];
const CATEGORIES: Array<{ id: ProductCategory | "all"; label: string }> = [
  { id: "all", label: "ทั้งหมด" }, ...Object.entries(CATEGORY_LABELS).map(([id, label]) => ({ id: id as ProductCategory, label })),
];

function matchesChestRange(chest: number | null, range: ChestRangeId) {
  if (range === "all") return true;
  if (chest === null) return false;
  if (range === "le34") return chest <= 34;
  if (range === "35-38") return chest >= 35 && chest <= 38;
  if (range === "39-42") return chest >= 39 && chest <= 42;
  return chest >= 43;
}

export default function StorefrontCatalog({ initialProducts, settings }: StorefrontCatalogProps) {
  const [products, setProducts] = useState(initialProducts);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<ProductStyle | "all">("all");
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | "all">("all");
  const [selectedSize, setSelectedSize] = useState<ProductSizeLabel | "all">("all");
  const [chestRange, setChestRange] = useState<ChestRangeId>("all");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [staffRole, setStaffRole] = useState<Extract<UserRole, "admin" | "staff"> | null>(null);
  const [cartCount, setCartCount] = useState(0);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    setCartCount(readCart().length);
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = await supabase.from("profiles").select("role,is_active").eq("id", user.id).maybeSingle();
      if (active && profile?.is_active && (profile.role === "admin" || profile.role === "staff")) setStaffRole(profile.role);
    })();
    const channel = supabase.channel("storefront-products").on("postgres_changes", { event: "*", schema: "public", table: "products" }, (payload) => {
      if (payload.eventType === "INSERT") {
        const product = payload.new as Product;
        if (product.status !== "draft") setProducts((prev) => [product, ...prev.filter((item) => item.id !== product.id)]);
      }
      else if (payload.eventType === "UPDATE") {
        const product = payload.new as Product;
        setProducts((prev) => product.status === "draft" ? prev.filter((item) => item.id !== product.id) : prev.some((item) => item.id === product.id) ? prev.map((item) => item.id === product.id ? product : item) : [product, ...prev]);
      }
      else if (payload.eventType === "DELETE") setProducts((prev) => prev.filter((item) => item.id !== (payload.old as { id: string }).id));
    }).subscribe();
    return () => { active = false; supabase.removeChannel(channel); };
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      if (onlyAvailable && item.status !== "available") return false;
      if (selectedStyle !== "all" && item.style !== selectedStyle) return false;
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (selectedSize !== "all" && item.size_label !== selectedSize) return false;
      if (!matchesChestRange(item.chest_inch, chestRange)) return false;
      return !q || `${item.sku} ${item.title} ${item.description ?? ""}`.toLowerCase().includes(q);
    });
  }, [products, searchQuery, selectedStyle, selectedCategory, selectedSize, chestRange, onlyAvailable]);
  const activeFilterCount = Number(selectedStyle !== "all") + Number(selectedSize !== "all") + Number(chestRange !== "all") + Number(onlyAvailable);
  function resetFilters() {
    setSelectedStyle("all"); setSelectedCategory("all"); setSelectedSize("all"); setChestRange("all"); setOnlyAvailable(false); setSearchQuery("");
  }

  return (
    <div className="storefront-shell min-h-screen bg-cream">
      <header className="sticky top-0 z-40 border-b border-stone-200/70 bg-[#FAF8F5]/85 backdrop-blur-md">
        <div className="mx-auto flex h-[68px] max-w-[1440px] items-center gap-3 px-4 sm:px-7 lg:px-10">
          <Link href="/" className="group flex shrink-0 items-center gap-2.5" aria-label="DD SHOP หน้าแรก">
            {settings?.logo_url ? <img src={settings.logo_url} alt={settings.brand_name} className="h-9 w-9 rounded-full border border-stone-200 object-contain" /> : <span className="grid h-9 w-9 place-items-center rounded-full border border-stone-900 text-[11px] font-semibold tracking-[-.08em]">DD</span>}
            <span className="leading-none"><span className="block font-display text-[15px] font-semibold tracking-[.17em] text-charcoal">{settings?.brand_name || "DD SHOP"}</span><span className="mt-1 hidden text-[9px] uppercase tracking-[.22em] text-stone-500 sm:block">{settings?.brand_tagline || "Curated wardrobe"}</span></span>
          </Link>
          <div className="relative mx-auto hidden w-full max-w-[440px] sm:block">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ค้นหาสินค้า หรือรหัส SKU" className="h-10 w-full rounded-full border border-stone-200/80 bg-white/75 pl-11 pr-4 text-[13px] outline-none transition focus:border-stone-400 focus:bg-white" />
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            <Link href="/cart" aria-label="ตะกร้าสินค้า" className="relative grid h-10 w-10 place-items-center rounded-full text-charcoal transition hover:bg-white"><ShoppingBag className="h-[18px] w-[18px] stroke-[1.5]" />{cartCount > 0 && <span className="absolute right-0.5 top-0.5 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-charcoal px-1 text-[9px] font-semibold text-white">{cartCount}</span>}</Link>
            <Link href="/profile" className="hidden h-10 items-center gap-2 rounded-full px-3 text-xs text-stone-700 transition hover:bg-white sm:flex"><UserRound className="h-4 w-4 stroke-[1.5]" />โปรไฟล์</Link>
            {staffRole && <Link href="/admin" className="hidden h-10 items-center gap-1.5 rounded-full border border-stone-300 px-3 text-[11px] font-medium text-charcoal transition hover:bg-white md:flex"><ShieldCheck className="h-3.5 w-3.5" />หลังบ้าน</Link>}
          </div>
        </div>
        <div className="border-t border-stone-200/60 sm:hidden"><div className="relative mx-auto max-w-[1440px] px-4 py-2.5"><Search className="absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" /><input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="ค้นหาไอเท็มที่ใช่..." className="h-10 w-full rounded-full border border-stone-200/80 bg-white/75 pl-10 pr-4 text-[13px] outline-none focus:border-stone-400" /></div></div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 pb-24 sm:px-7 lg:px-10">
        <section className="editorial-hero relative mt-4 overflow-hidden rounded-[1.65rem] border border-stone-200/70 bg-[#EAE6DF] sm:mt-7">
          <div className="editorial-hero-image absolute inset-0" aria-hidden="true" style={settings?.hero_image_url || products[0]?.images?.[0] ? { backgroundImage: `linear-gradient(90deg, rgb(26 23 21 / 42%), rgb(30 26 23 / 10%)), url("${settings?.hero_image_url || products[0]?.images?.[0]}")` } : undefined} />
          <div className="editorial-hero-overlay absolute inset-0" aria-hidden="true" />
          <div className="relative flex min-h-[440px] flex-col justify-between px-6 py-7 text-white sm:min-h-[510px] sm:px-10 sm:py-9 lg:min-h-[550px] lg:px-[7%]">
            <div className="flex items-center justify-between gap-3"><span className="text-[9px] font-medium uppercase tracking-[.28em] sm:text-[10px]">{settings?.hero_kicker || "CURATED 1-OF-1 VINTAGE & BOUTIQUE"}</span><span className="hidden text-[10px] uppercase tracking-[.2em] text-white/75 sm:block">{settings?.location_text || "BANGKOK · THAILAND"}</span></div>
            <div className="max-w-[690px] py-10">
              <p className="mb-4 flex items-center gap-2 text-[10px] uppercase tracking-[.2em] text-white/80"><Sparkles className="h-3.5 w-3.5" />Find your one and only</p>
              <h1 className="max-w-[660px] font-display text-[clamp(2.8rem,7vw,6.5rem)] font-medium leading-[.92] tracking-[-.065em]">{settings?.hero_title || "A little piece"}<br /><em className="font-normal">{settings?.hero_emphasis || "of you."}</em></h1>
              <p className="mt-5 max-w-[460px] text-sm leading-7 text-white/85 sm:text-[15px]">{settings?.hero_subtitle || "คัดสรรเสื้อผ้าชิ้นพิเศษจากเกาหลีและญี่ปุ่น ให้ทุกวันเป็นวันที่แต่งตัวในแบบของคุณ"}</p>
              <div className="mt-7 flex flex-wrap gap-2"><a href="#collection" className="inline-flex h-11 items-center gap-3 rounded-full bg-white px-5 text-xs font-medium text-charcoal transition hover:bg-[#F4EEE8]">{settings?.hero_cta_label || "เลือกชมคอลเลกชัน"} <ArrowDown className="h-3.5 w-3.5" /></a><span className="inline-flex h-11 items-center rounded-full border border-white/40 px-4 text-[10px] text-white/90">{settings?.promise_text || "คัดเกรดพรีเมียม · ซักอบไอน้ำ · ส่งไวทั่วไทย"}</span></div>
            </div>
            <div className="flex flex-col justify-between gap-4 border-t border-white/30 pt-4 sm:flex-row sm:items-end"><p className="max-w-[350px] text-[10px] leading-5 text-white/75">ONE PIECE, ONE STORY<br />ทุกชิ้นมีเพียงตัวเดียวในคอลเลกชัน</p><div className="flex flex-wrap gap-2">{([{ id: "korean", label: "Korean Chic" }, { id: "japanese", label: "Japanese Minimal" }, { id: "chinese", label: "Chinese Vintage" }] as const).map((style) => <button key={style.id} type="button" onClick={() => { setSelectedStyle(style.id); document.getElementById("collection")?.scrollIntoView({ behavior: "smooth" }); }} className={`rounded-full border px-3 py-2 text-[10px] transition ${selectedStyle === style.id ? "border-white bg-white text-charcoal" : "border-white/45 text-white hover:bg-white/15"}`}>{style.label}</button>)}</div></div>
          </div>
        </section>

        <section id="collection" className="scroll-mt-28 pt-12 sm:pt-[4.5rem]">
          <div className="mb-5 flex items-end justify-between gap-4"><div><p className="mb-1.5 text-[9px] uppercase tracking-[.25em] text-stone-500">THE CURATED EDIT · 01</p><h2 className="font-display text-3xl font-medium tracking-[-.045em] text-charcoal sm:text-4xl">{settings?.collection_title || "New arrivals"}<span className="ml-2 align-top text-base font-normal text-stone-400">/ {settings?.collection_subtitle || "คอลเลกชันล่าสุด"}</span></h2></div><p className="pb-1 text-xs text-stone-500"><span className="font-medium text-charcoal">{filteredProducts.length}</span> ชิ้น</p></div>
          <nav aria-label="หมวดหมู่สินค้า" className="hide-scrollbar -mx-4 mb-4 flex gap-1 overflow-x-auto border-y border-stone-200/80 px-4 sm:mx-0 sm:px-0">{CATEGORIES.map(({ id, label }) => <button key={id} type="button" onClick={() => setSelectedCategory(id)} className={`relative shrink-0 px-3 py-3.5 text-xs transition sm:px-4 ${selectedCategory === id ? "font-semibold text-charcoal" : "text-stone-500 hover:text-charcoal"}`}>{label}{selectedCategory === id && <span className="absolute inset-x-3 bottom-0 h-px bg-charcoal sm:inset-x-4" />}</button>)}<button type="button" onClick={() => setFilterOpen(true)} className="ml-auto inline-flex shrink-0 items-center gap-2 px-3 text-xs text-charcoal sm:px-4"><SlidersHorizontal className="h-3.5 w-3.5" />ตัวกรองละเอียด{activeFilterCount > 0 && <span className="grid h-4 w-4 place-items-center rounded-full bg-charcoal text-[9px] text-white">{activeFilterCount}</span>}</button></nav>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-1.5">{Object.entries(STYLE_META).map(([id, meta]) => <button key={id} type="button" onClick={() => setSelectedStyle(selectedStyle === id ? "all" : id as ProductStyle)} className={`rounded-full border px-3 py-1.5 text-[10px] transition ${selectedStyle === id ? "border-charcoal bg-charcoal text-white" : "border-stone-200 bg-white/60 text-stone-600 hover:border-stone-400"}`}>{meta.label}</button>)}</div><span className="hidden items-center gap-1 text-[10px] text-stone-500 sm:inline-flex"><Check className="h-3 w-3" />คัดทีละชิ้นอย่างตั้งใจ</span></div>

          {filteredProducts.length === 0 ? <div className="rounded-[1.5rem] border border-stone-200/70 bg-white/75 px-5 py-16 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-stone-200 text-stone-500"><ShoppingBag className="h-5 w-5 stroke-[1.3]" /></span><p className="mt-5 font-display text-xl tracking-tight text-charcoal">A new favorite is waiting.</p><p className="mt-2 text-sm text-stone-500">ยังไม่มีสินค้าที่ตรงกับตัวกรอง ลองเลือกดูหมวดอื่นนะคะ</p><div className="mt-5 flex justify-center gap-2"><button type="button" onClick={resetFilters} className="rounded-full border border-stone-300 px-4 py-2 text-xs text-charcoal hover:bg-white">ล้างตัวกรอง</button>{staffRole && <Link href="/admin/products" className="rounded-full bg-charcoal px-4 py-2 text-xs text-white">เพิ่มสินค้า</Link>}</div></div> : <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4">{filteredProducts.map((product, index) => {
            const styleMeta = STYLE_META[product.style]; const coverImage = product.images?.[0]; const secondImage = product.images?.[1];
            return <Link key={product.id} href={`/p/${encodeURIComponent(product.sku)}`} className="group min-w-0">
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-[#ECE8E2]">
                {coverImage ? <><img src={coverImage} alt={product.title} loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.045] ${secondImage ? "group-hover:opacity-0" : ""}`} />{secondImage && <img src={secondImage} alt={`${product.title} ภาพเพิ่มเติม`} loading="lazy" className="absolute inset-0 h-full w-full object-cover opacity-0 transition duration-700 group-hover:scale-[1.045] group-hover:opacity-100" />}</> : <div className="grid h-full place-items-center text-xs text-stone-400">DD SHOP · EDIT</div>}
                <span className="absolute left-2.5 top-2.5 rounded-full bg-white/85 px-2.5 py-1 text-[9px] font-medium text-charcoal backdrop-blur-sm sm:left-3 sm:top-3">{product.size_label}{product.chest_inch ? ` · อก ${product.chest_inch}\"` : ""}</span>
                <span className="absolute right-2.5 top-2.5 rounded-full bg-white/85 px-2.5 py-1 text-[10px] font-medium text-charcoal backdrop-blur-sm sm:right-3 sm:top-3">{formatPrice(product.price)}</span>
                {product.status !== "available" && <div className="absolute inset-0 grid place-items-center bg-charcoal/25"><span className="border border-white/70 bg-[#FAF8F5]/90 px-4 py-2 text-[10px] font-semibold tracking-[.19em] text-charcoal">{product.status === "sold" ? "SOLD OUT" : STATUS_META[product.status].label}</span></div>}
                <span className="absolute bottom-3 right-3 grid h-8 w-8 translate-y-2 place-items-center rounded-full bg-white text-charcoal opacity-0 shadow-sm transition group-hover:translate-y-0 group-hover:opacity-100"><ArrowUpRight className="h-4 w-4" /></span>
              </div>
              <div className="px-0.5 pt-3"><div className="mb-1.5 flex items-center justify-between gap-2"><span className="text-[9px] uppercase tracking-[.12em] text-stone-500">{styleMeta.label}</span><span className="font-mono text-[9px] text-stone-400">{String(index + 1).padStart(2, "0")}</span></div><h3 className="line-clamp-2 text-[12px] font-medium leading-5 text-charcoal sm:text-[13px]">{product.title}</h3><p className="mt-1.5 text-[10px] text-stone-500">{CATEGORY_LABELS[product.category]} · SKU {product.sku}</p></div>
            </Link>;
          })}</div>}
        </section>
        <footer className="mt-16 border-t border-stone-200/80 py-7 text-center"><p className="font-display text-[10px] font-semibold tracking-[.2em] text-charcoal">{settings?.brand_name || "DD SHOP"} · {settings?.footer_tagline || "DRESS LIKE YOURSELF"}</p><p className="mt-2 text-[10px] text-stone-500">เสื้อผ้าคัดสรรชิ้นเดียว · ส่งความพิเศษถึงบ้านคุณ</p></footer>
      </main>

      {filterOpen && <div className="fixed inset-0 z-50 bg-charcoal/35 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setFilterOpen(false); }}><section role="dialog" aria-modal="true" aria-labelledby="filter-title" className="absolute inset-x-0 bottom-0 max-h-[88vh] overflow-y-auto rounded-t-[1.7rem] bg-[#FAF8F5] p-5 pb-8 shadow-2xl sm:inset-x-auto sm:bottom-auto sm:right-5 sm:top-[84px] sm:w-[380px] sm:rounded-3xl sm:border sm:border-stone-200 sm:p-6"><div className="mb-6 flex items-start justify-between border-b border-stone-200 pb-4"><div><p className="text-[9px] uppercase tracking-[.2em] text-stone-500">REFINE YOUR EDIT</p><h2 id="filter-title" className="mt-1 font-display text-xl text-charcoal">ตัวกรองสินค้า</h2></div><button type="button" aria-label="ปิดตัวกรอง" onClick={() => setFilterOpen(false)} className="grid h-9 w-9 place-items-center rounded-full border border-stone-200 bg-white"><X className="h-4 w-4" /></button></div>
          <div className="space-y-6"><div><p className="mb-2 text-[10px] uppercase tracking-[.15em] text-stone-500">STYLE</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setSelectedStyle("all")} className={`rounded-full border px-3 py-2 text-xs ${selectedStyle === "all" ? "border-charcoal bg-charcoal text-white" : "border-stone-200 bg-white"}`}>ทั้งหมด</button>{Object.entries(STYLE_META).map(([id, meta]) => <button key={id} type="button" onClick={() => setSelectedStyle(id as ProductStyle)} className={`rounded-full border px-3 py-2 text-xs ${selectedStyle === id ? "border-charcoal bg-charcoal text-white" : "border-stone-200 bg-white"}`}>{meta.label}</button>)}</div></div>
            <div><p className="mb-2 text-[10px] uppercase tracking-[.15em] text-stone-500">SIZE</p><div className="flex flex-wrap gap-2"><button type="button" onClick={() => setSelectedSize("all")} className={`rounded-full border px-3 py-2 text-xs ${selectedSize === "all" ? "border-charcoal bg-charcoal text-white" : "border-stone-200 bg-white"}`}>All</button>{SIZE_OPTIONS.map((size) => <button key={size} type="button" onClick={() => setSelectedSize(size)} className={`min-w-10 rounded-full border px-3 py-2 text-xs ${selectedSize === size ? "border-charcoal bg-charcoal text-white" : "border-stone-200 bg-white"}`}>{size}</button>)}</div></div>
            <div><p className="mb-2 text-[10px] uppercase tracking-[.15em] text-stone-500">CHEST · INCH</p><div className="grid grid-cols-2 gap-2">{CHEST_RANGES.map((range) => <button key={range.id} type="button" onClick={() => setChestRange(range.id)} className={`rounded-xl border px-3 py-2.5 text-left text-xs ${chestRange === range.id ? "border-charcoal bg-charcoal text-white" : "border-stone-200 bg-white text-stone-600"}`}>{range.label}</button>)}</div></div>
            <label className="flex items-center justify-between border-t border-stone-200 pt-4 text-xs text-charcoal">แสดงเฉพาะสินค้าพร้อมส่ง<input type="checkbox" checked={onlyAvailable} onChange={(event) => setOnlyAvailable(event.target.checked)} className="h-4 w-4 accent-stone-900" /></label>
          </div><div className="mt-6 flex gap-2"><button type="button" onClick={resetFilters} className="h-11 flex-1 rounded-full border border-stone-300 text-xs text-charcoal">ล้างทั้งหมด</button><button type="button" onClick={() => setFilterOpen(false)} className="inline-flex h-11 flex-[1.5] items-center justify-center gap-2 rounded-full bg-charcoal text-xs font-medium text-white">แสดง {filteredProducts.length} รายการ <ArrowRight className="h-3.5 w-3.5" /></button></div>
        </section></div>}

      <nav className="storefront-mobile-nav fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-stone-200/80 bg-[#FAF8F5]/95 px-4 backdrop-blur-md sm:hidden"><Link href="/" className="flex flex-col items-center gap-1 py-2 text-charcoal"><Home className="h-[18px] w-[18px] stroke-[1.5]" /><span className="text-[9px]">หน้าแรก</span></Link><button type="button" onClick={() => setFilterOpen(true)} className="flex flex-col items-center gap-1 py-2 text-stone-600"><SlidersHorizontal className="h-[18px] w-[18px] stroke-[1.5]" /><span className="text-[9px]">ตัวกรอง</span></button><Link href="/cart" className="flex flex-col items-center gap-1 py-2 text-stone-600"><ShoppingBag className="h-[18px] w-[18px] stroke-[1.5]" /><span className="text-[9px]">ตะกร้า{cartCount ? ` (${cartCount})` : ""}</span></Link><Link href="/profile" className="flex flex-col items-center gap-1 py-2 text-stone-600"><UserRound className="h-[18px] w-[18px] stroke-[1.5]" /><span className="text-[9px]">โปรไฟล์</span></Link>{staffRole && <Link href="/admin" className="flex flex-col items-center gap-1 py-2 text-charcoal"><ShieldCheck className="h-[18px] w-[18px]" /><span className="text-[9px]">หลังบ้าน</span></Link>}</nav>
    </div>
  );
}
