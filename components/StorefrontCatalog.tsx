"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Home,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  CATEGORY_LABELS,
  SIZE_OPTIONS,
  STATUS_META,
  STYLE_META,
  formatPrice,
} from "@/lib/product-labels";
import type {
  Product,
  ProductCategory,
  ProductSizeLabel,
  ProductStyle,
  UserRole,
} from "@/types/database";

interface StorefrontCatalogProps {
  initialProducts: Product[];
}

const CHEST_RANGES = [
  { id: "all", label: "ทุกรอบอก" },
  { id: "le34", label: "อก ≤ 34\"" },
  { id: "35-38", label: "อก 35\" – 38\"" },
  { id: "39-42", label: "อก 39\" – 42\"" },
  { id: "ge43", label: "อก 43\" ขึ้นไป" },
] as const;

type ChestRangeId = (typeof CHEST_RANGES)[number]["id"];

function matchesChestRange(chest: number | null, range: ChestRangeId): boolean {
  if (range === "all") return true;
  if (chest === null) return false;
  if (range === "le34") return chest <= 34;
  if (range === "35-38") return chest >= 35 && chest <= 38;
  if (range === "39-42") return chest >= 39 && chest <= 42;
  return chest >= 43;
}

export default function StorefrontCatalog({
  initialProducts,
}: StorefrontCatalogProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStyle, setSelectedStyle] = useState<ProductStyle | "all">("all");
  const [selectedCategory, setSelectedCategory] = useState<
    ProductCategory | "all"
  >("all");
  const [selectedSize, setSelectedSize] = useState<ProductSizeLabel | "all">(
    "all",
  );
  const [chestRange, setChestRange] = useState<ChestRangeId>("all");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [staffRole, setStaffRole] = useState<Extract<UserRole, "admin" | "staff"> | null>(null);

  // Real-time product updates (new items, reserved, sold)
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    void (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: profile } = await supabase.from("profiles").select("role,is_active").eq("id", user.id).maybeSingle();
      if (active && profile?.is_active && (profile.role === "admin" || profile.role === "staff")) {
        setStaffRole(profile.role);
      }
    })();
    const channel = supabase
      .channel("storefront-products")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
        (payload) => {
          if (payload.eventType === "INSERT") {
            const inserted = payload.new as Product;
            setProducts((prev) => [inserted, ...prev]);
          } else if (payload.eventType === "UPDATE") {
            const updated = payload.new as Product;
            setProducts((prev) =>
              prev.map((item) => (item.id === updated.id ? updated : item)),
            );
          } else if (payload.eventType === "DELETE") {
            const deletedId = (payload.old as { id: string }).id;
            setProducts((prev) => prev.filter((item) => item.id !== deletedId));
          }
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((item) => {
      if (onlyAvailable && item.status !== "available") return false;
      if (selectedStyle !== "all" && item.style !== selectedStyle) return false;
      if (selectedCategory !== "all" && item.category !== selectedCategory)
        return false;
      if (selectedSize !== "all" && item.size_label !== selectedSize)
        return false;
      if (!matchesChestRange(item.chest_inch, chestRange)) return false;
      if (q) {
        const hay = `${item.sku} ${item.title} ${item.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    products,
    searchQuery,
    selectedStyle,
    selectedCategory,
    selectedSize,
    chestRange,
    onlyAvailable,
  ]);

  const activeFilterCount =
    (selectedStyle !== "all" ? 1 : 0) +
    (selectedCategory !== "all" ? 1 : 0) +
    (selectedSize !== "all" ? 1 : 0) +
    (chestRange !== "all" ? 1 : 0) +
    (onlyAvailable ? 1 : 0);

  function resetFilters() {
    setSelectedStyle("all");
    setSelectedCategory("all");
    setSelectedSize("all");
    setChestRange("all");
    setOnlyAvailable(false);
    setSearchQuery("");
  }

  const filterPanel = (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-charcoal flex items-center gap-1.5">
          <SlidersHorizontal className="w-4 h-4 text-primary" />
          ตัวกรองสินค้า
        </h2>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetFilters}
            className="storefront-filter-control inline-flex items-center gap-1 text-xs text-primary hover:underline cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            ล้างตัวกรอง
          </button>
        )}
      </div>

      {/* Style */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
          สไตล์
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedStyle("all")}
            className={`storefront-filter-control px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              selectedStyle === "all"
                ? "bg-charcoal text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            ทั้งหมด
          </button>
          {(Object.keys(STYLE_META) as ProductStyle[]).map((style) => (
            <button
              key={style}
              type="button"
              onClick={() => setSelectedStyle(style)}
              className={`storefront-filter-control px-3 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                selectedStyle === style
                  ? "ring-2 ring-charcoal " + STYLE_META[style].badgeClass
                  : STYLE_META[style].badgeClass + " opacity-80 hover:opacity-100"
              }`}
            >
              {STYLE_META[style].label}
            </button>
          ))}
        </div>
      </div>

      {/* Category */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
          หมวดหมู่
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`storefront-filter-control px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              selectedCategory === "all"
                ? "bg-charcoal text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            ทั้งหมด
          </button>
          {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`storefront-filter-control px-3 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? "bg-primary text-white"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>
      </div>

      {/* Size */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
          ไซส์
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedSize("all")}
            className={`storefront-filter-control px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              selectedSize === "all"
                ? "bg-charcoal text-white"
                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
            }`}
          >
            All
          </button>
          {SIZE_OPTIONS.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setSelectedSize(sz)}
              className={`storefront-filter-control px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                selectedSize === sz
                  ? "bg-primary text-white"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      {/* Chest Inch */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wide">
          รอบอก (นิ้ว)
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {CHEST_RANGES.map((range) => (
            <button
              key={range.id}
              type="button"
              onClick={() => setChestRange(range.id)}
              className={`storefront-filter-control px-2.5 py-1.5 rounded-xl text-xs font-medium text-left transition-colors cursor-pointer ${
                chestRange === range.id
                  ? "bg-charcoal text-white"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              {range.label}
            </button>
          ))}
        </div>
      </div>

      {/* Available Only */}
      <label className="storefront-filter-control flex items-center justify-between gap-2 pt-2 border-t border-stone-100 cursor-pointer">
        <span className="text-xs font-medium text-charcoal">
          แสดงเฉพาะสินค้าพร้อมส่ง
        </span>
        <input
          type="checkbox"
          checked={onlyAvailable}
          onChange={(e) => setOnlyAvailable(e.target.checked)}
          className="h-5 w-5 accent-primary rounded cursor-pointer"
        />
      </label>
    </div>
  );

  return (
    <div className="storefront-shell min-h-screen bg-cream">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-cream/90 backdrop-blur-md border-b border-stone-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-price-tag text-price-text font-bold text-sm shadow-xs">
              DD
            </span>
            <div className="leading-tight">
              <span className="font-display font-bold text-charcoal text-base sm:text-lg block">
                DD SHOP
              </span>
              <span className="hidden sm:block text-[11px] text-stone-500">
                Korean &amp; Japanese Boutique
              </span>
            </div>
          </Link>

          <div className="flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อสินค้า หรือรหัส SKU..."
              className="min-h-11 w-full rounded-full border border-stone-200 bg-white pl-10 pr-4 py-2 text-sm text-charcoal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsMobileFilterOpen(true)}
              className="storefront-filter-control lg:hidden inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-charcoal hover:bg-stone-50 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
              <span>กรอง</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-primary text-white text-[10px]">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <Link
              href="/profile"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-charcoal hover:bg-stone-50 transition-colors"
            >
              <User className="w-3.5 h-3.5 text-primary" />
              โปรไฟล์
            </Link>
            {staffRole && <Link href="/admin" className="hidden md:inline-flex items-center rounded-full bg-badge-kr-bg px-3.5 py-2 text-xs font-medium text-badge-kr-text hover:opacity-90">หลังบ้าน (Admin)</Link>}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 flex gap-6">
        {/* Desktop Fixed Left Sidebar Filter (>1024px) */}
        <aside className="hidden lg:block w-64 shrink-0">
          <div className="sticky top-22 bg-card rounded-2xl border border-stone-200/80 p-5 shadow-xs">
            {filterPanel}
          </div>
        </aside>

        {/* Product Grid Area */}
        <main className="flex-1 min-w-0">
          {/* Editorial Banner */}
          <div className="mb-5 rounded-2xl bg-card border border-stone-200/80 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-badge-kr-bg text-badge-kr-text text-xs font-medium mb-1.5">
                <Sparkles className="w-3 h-3" />
                คัดเกรดอย่างละ 1 ตัวเท่านั้น
              </div>
              <h1 className="text-lg sm:text-xl font-bold text-charcoal">
                เสื้อผ้าแฟชั่นมือสอง สไตล์เกาหลี &amp; ญี่ปุ่น
              </h1>
            </div>
            <p className="text-xs sm:text-sm text-stone-500">
              พบสินค้า{" "}
              <span className="font-semibold text-charcoal">
                {filteredProducts.length}
              </span>{" "}
              รายการ
            </p>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-card rounded-2xl border border-stone-200/80 p-10 text-center space-y-3">
              <p className="text-charcoal font-semibold">
                ไม่พบสินค้าที่ตรงกับตัวกรอง
              </p>
              <p className="text-sm text-stone-500">
                ลองเปลี่ยนไซส์ สไตล์ หรือล้างตัวกรองเพื่อดูสินค้าทั้งหมด
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-white text-sm font-medium px-4 py-2 hover:bg-rose-600 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                แสดงสินค้าทั้งหมด
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
              {filteredProducts.map((product) => {
                const styleMeta = STYLE_META[product.style];
                const statusMeta = STATUS_META[product.status];
                const coverImage = product.images?.[0];

                return (
                  <Link
                    key={product.id}
                    href={`/p/${encodeURIComponent(product.sku)}`}
                    className="group bg-card rounded-2xl border border-stone-200/80 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col"
                  >
                    <div className="relative aspect-[3/4] bg-stone-100 overflow-hidden">
                      {coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={coverImage}
                          alt={product.title}
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-stone-400">
                          ไม่มีรูปภาพ
                        </div>
                      )}

                      {/* Signature Yellow Price Tag */}
                      <div className="absolute top-2.5 left-2.5 rounded-lg bg-price-tag text-price-text font-bold text-sm px-2.5 py-1 shadow-sm">
                        {formatPrice(product.price)}
                      </div>

                      {/* Status Overlay */}
                      {product.status !== "available" && (
                        <div className="absolute inset-0 bg-charcoal/40 flex items-center justify-center">
                          <span
                            className={`px-3 py-1 rounded-full text-xs font-bold shadow-sm ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-3 flex-1 flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center gap-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${styleMeta.badgeClass}`}
                        >
                          {styleMeta.label}
                        </span>
                        {product.condition_badge && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-badge-cond-bg text-badge-cond-text">
                            {product.condition_badge}
                          </span>
                        )}
                      </div>

                      <h2 className="text-sm font-semibold text-charcoal line-clamp-2 leading-snug">
                        {product.title}
                      </h2>

                      <div className="mt-auto pt-1 flex items-center justify-between text-[11px] text-stone-500">
                        <span className="font-mono">{product.sku}</span>
                        <span>
                          ไซส์ {product.size_label}
                          {product.chest_inch ? ` · อก ${product.chest_inch}"` : ""}
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Filter Bottom Sheet (<1024px) */}
      {isMobileFilterOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-charcoal/40 backdrop-blur-[2px]">
          <div
            className="flex-1"
            onClick={() => setIsMobileFilterOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="storefront-filter-title"
            className="storefront-filter-sheet bg-card rounded-t-3xl p-5 max-h-[82vh] overflow-y-auto shadow-xl"
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100">
              <span
                id="storefront-filter-title"
                className="text-sm font-bold text-charcoal"
              >
                เลือกตัวกรอง
              </span>
              <button
                type="button"
                onClick={() => setIsMobileFilterOpen(false)}
                aria-label="ปิดตัวกรอง"
                className="storefront-filter-control p-1.5 rounded-full hover:bg-stone-100 text-stone-500 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {filterPanel}
            <button
              type="button"
              onClick={() => setIsMobileFilterOpen(false)}
              className="storefront-filter-control mt-6 w-full rounded-xl bg-primary text-white font-medium py-3 text-sm cursor-pointer"
            >
              ดูสินค้า ({filteredProducts.length} รายการ)
            </button>
          </div>
        </div>
      )}

      {/* Mobile Sticky Bottom Navigation (<640px) */}
      <nav className="storefront-mobile-nav sm:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-md border-t border-stone-200 flex items-center justify-around px-4">
        <Link
          href="/"
          className="flex flex-col items-center gap-0.5 text-primary text-[11px] font-medium"
        >
          <Home className="w-5 h-5" />
          หน้าแรก
        </Link>
        <button
          type="button"
          onClick={() => setIsMobileFilterOpen(true)}
          className="flex flex-col items-center gap-0.5 text-stone-600 text-[11px] font-medium cursor-pointer"
        >
          <SlidersHorizontal className="w-5 h-5" />
          ตัวกรอง{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </button>
        <Link
          href="/profile"
          className="flex flex-col items-center gap-0.5 text-stone-600 text-[11px] font-medium"
        >
          <User className="w-5 h-5" />
          โปรไฟล์
        </Link>
        {staffRole && <Link href="/admin" className="flex flex-col items-center gap-0.5 text-badge-kr-text text-[11px] font-medium"><ShieldCheck className="w-5 h-5" />หลังบ้าน</Link>}
      </nav>
    </div>
  );
}
