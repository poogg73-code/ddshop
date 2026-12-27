import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Loader2, Ruler, ShoppingBag, Tag } from "lucide-react";
import { createPublicClient } from "@/lib/supabase/public";
import {
  CATEGORY_LABELS,
  STATUS_META,
  STYLE_META,
  formatPrice,
} from "@/lib/product-labels";
import ProductGallery from "@/components/ProductGallery";
import IgStoryButton from "@/components/IgStoryButton";
import type { Product } from "@/types/database";

interface ProductPageProps {
  params: Promise<{ sku: string }>;
}

async function getProductBySku(rawSku: string): Promise<Product | null> {
  try {
    const sku = decodeURIComponent(rawSku);
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("sku", sku)
      .single<Product>();

    if (error) return null;
    return data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { sku } = await params;
  const product = await getProductBySku(sku);

  if (!product) {
    return {
      title: "ไม่พบสินค้า | DD SHOP",
    };
  }

  const priceText = formatPrice(product.price);
  const styleLabel = STYLE_META[product.style].label;
  const title = `${product.title} (${priceText}) | DD SHOP`;
  const description = `${styleLabel} · ไซส์ ${product.size_label}${
    product.chest_inch ? ` · อก ${product.chest_inch}"` : ""
  } · รหัส ${product.sku}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [
        {
          url: `/p/${encodeURIComponent(product.sku)}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/p/${encodeURIComponent(product.sku)}/opengraph-image`],
    },
  };
}

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ sku: string }>;
}) {
  await connection();
  const { sku: rawSku } = await params;
  const product = await getProductBySku(rawSku);

  if (!product) {
    notFound();
  }

  const styleMeta = STYLE_META[product.style];
  const statusMeta = STATUS_META[product.status];
  const isAvailable = product.status === "available";

  return (
    <div className="min-h-screen bg-cream pb-24 sm:pb-12">
      <header className="sticky top-0 z-30 bg-cream/90 backdrop-blur-md border-b border-stone-200/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-charcoal transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            กลับหน้าร้าน
          </Link>
          <span className="font-mono text-xs text-stone-500">
            SKU: {product.sku}
          </span>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {/* Desktop Split 2 Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <ProductGallery
            images={product.images ?? []}
            title={product.title}
            price={product.price}
            status={product.status}
          />

          <div className="bg-card rounded-2xl border border-stone-200/80 p-6 sm:p-8 shadow-xs space-y-6">
            {/* Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-3 py-1 rounded-full text-xs font-medium ${styleMeta.badgeClass}`}
              >
                {styleMeta.label}
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-medium bg-stone-100 text-stone-700">
                {CATEGORY_LABELS[product.category]}
              </span>
              {product.condition_badge && (
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-badge-cond-bg text-badge-cond-text">
                  {product.condition_badge}
                </span>
              )}
              <span
                className={`px-3 py-1 rounded-full text-xs font-semibold ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            </div>

            {/* Title & Signature Yellow Price Tag */}
            <div className="space-y-3">
              <h1 className="text-2xl sm:text-3xl font-bold text-charcoal leading-snug">
                {product.title}
              </h1>
              <div className="inline-flex items-center gap-2 rounded-xl bg-price-tag text-price-text font-bold text-2xl px-4 py-2 shadow-xs">
                <Tag className="w-5 h-5" />
                <span>{formatPrice(product.price)}</span>
              </div>
            </div>

            {/* Measurements */}
            <div className="rounded-2xl bg-cream border border-stone-200/70 p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-charcoal">
                <Ruler className="w-4 h-4 text-primary" />
                สัดส่วนสินค้าจริง
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="bg-white rounded-xl p-2.5 border border-stone-200/60">
                  <span className="block text-[11px] text-stone-500">ไซส์</span>
                  <span className="font-bold text-charcoal">
                    {product.size_label}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-stone-200/60">
                  <span className="block text-[11px] text-stone-500">รอบอก</span>
                  <span className="font-bold text-charcoal">
                    {product.chest_inch ? `${product.chest_inch}"` : "-"}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-stone-200/60">
                  <span className="block text-[11px] text-stone-500">รอบเอว</span>
                  <span className="font-bold text-charcoal">
                    {product.waist_inch ? `${product.waist_inch}"` : "-"}
                  </span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-stone-200/60">
                  <span className="block text-[11px] text-stone-500">ความยาว</span>
                  <span className="font-bold text-charcoal">
                    {product.length_inch ? `${product.length_inch}"` : "-"}
                  </span>
                </div>
              </div>
            </div>

            {/* Description */}
            {product.description && (
              <div className="space-y-1.5">
                <h2 className="text-sm font-semibold text-charcoal">
                  รายละเอียดเพิ่มเติม
                </h2>
                <p className="text-sm text-stone-600 leading-relaxed whitespace-pre-line">
                  {product.description}
                </p>
              </div>
            )}

            {/* Desktop Actions */}
            <div className="pt-2 flex flex-col gap-3">
              <button
                type="button"
                disabled={!isAvailable}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary hover:bg-rose-600 disabled:bg-stone-300 disabled:cursor-not-allowed text-white font-semibold py-3.5 px-5 transition-colors cursor-pointer"
              >
                <ShoppingBag className="w-5 h-5" />
                {isAvailable
                  ? `จองและสั่งซื้อทันที (${formatPrice(product.price)})`
                  : statusMeta.label}
              </button>

              <IgStoryButton sku={product.sku} />
            </div>
          </div>
        </div>
      </main>

      {/* Mobile Sticky Action Bar (<640px) */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-card/95 backdrop-blur-md border-t border-stone-200 px-4 py-3 flex items-center justify-between gap-3">
        <div className="rounded-lg bg-price-tag text-price-text font-bold text-base px-3 py-1.5 shrink-0">
          {formatPrice(product.price)}
        </div>
        <button
          type="button"
          disabled={!isAvailable}
          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary disabled:bg-stone-300 text-white font-semibold text-sm py-2.5 px-4"
        >
          <ShoppingBag className="w-4 h-4" />
          {isAvailable ? "จองและสั่งซื้อ" : statusMeta.label}
        </button>
      </div>
    </div>
  );
}

export default function ProductDetailPage({ params }: ProductPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-cream flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </main>
      }
    >
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
