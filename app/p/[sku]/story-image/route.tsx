import { ImageResponse } from "next/og";
import { createPublicClient } from "@/lib/supabase/public";
import { loadPromptFont } from "@/lib/og-font";
import {
  CATEGORY_LABELS,
  STATUS_META,
  STYLE_META,
  formatPrice,
} from "@/lib/product-labels";
import type { Product } from "@/types/database";
import { PUBLIC_PRODUCT_COLUMNS } from "@/lib/public-products";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ sku: string }> },
) {
  const { sku: rawSku } = await params;
  const sku = decodeURIComponent(rawSku);
  const currentHost = new URL(request.url).host;

  const supabase = createPublicClient();
  const [{ data: product }, fontBold] = await Promise.all([
    supabase.from("products").select(PUBLIC_PRODUCT_COLUMNS).eq("sku", sku).single<Omit<Product, "reserved_by" | "created_by">>(),
    loadPromptFont(700),
  ]);

  if (!product) {
    return new Response("Product not found", { status: 404 });
  }

  const fonts = fontBold
    ? [{ name: "Prompt", data: fontBold, style: "normal" as const, weight: 700 as const }]
    : undefined;

  const styleMeta = STYLE_META[product.style];
  const statusMeta = STATUS_META[product.status];
  const statusColors = product.status === "available"
    ? { bg: "#D1FAE5", fg: "#166534" }
    : product.status === "reserved"
      ? { bg: "#FEF3C7", fg: "#92400E" }
      : { bg: "#E7E5E4", fg: "#57534E" };
  const coverImage = product.images?.[0];

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#FAF8F5",
          padding: 56,
          justifyContent: "space-between",
          fontFamily: fontBold ? "Prompt" : "sans-serif",
        }}
      >
        {/* Top Brand Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                display: "flex",
                backgroundColor: "#FACC15",
                color: "#1C1917",
                padding: "8px 18px",
                borderRadius: 14,
                fontSize: 28,
                fontWeight: 700,
              }}
            >
              DD SHOP
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 24,
                color: "#78716C",
              }}
            >
                {currentHost}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              backgroundColor: styleMeta.bgHex,
              color: styleMeta.textHex,
              padding: "10px 22px",
              borderRadius: 999,
              fontSize: 24,
              fontWeight: 700,
            }}
          >
            {styleMeta.label}
          </div>
        </div>

        {/* Center Product Image with Yellow Price Tag */}
        <div
          style={{
            width: "100%",
            height: 820,
            display: "flex",
            borderRadius: 36,
            overflow: "hidden",
            backgroundColor: "#FFFFFF",
            border: "3px solid #E7E5E4",
            position: "relative",
          }}
        >
          {coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverImage}
              alt={product.title}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
              }}
            />
          ) : (
            <div
              style={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 36,
                color: "#78716C",
              }}
            >
              DD SHOP
            </div>
          )}

          {/* Signature Yellow Price Tag */}
          <div
            style={{
              position: "absolute",
              top: 32,
              left: 32,
              display: "flex",
              backgroundColor: "#FACC15",
              color: "#1C1917",
              padding: "18px 38px",
              borderRadius: 22,
              fontSize: 64,
              fontWeight: 700,
              boxShadow: "0 10px 28px rgba(28, 25, 23, 0.18)",
            }}
          >
            {formatPrice(product.price)}
          </div>
        </div>

        {/* Bottom Product Info */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 14,
            backgroundColor: "#FFFFFF",
            borderRadius: 28,
            padding: "28px 32px",
            border: "2px solid #E7E5E4",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 38,
              fontWeight: 700,
              color: "#292524",
              lineHeight: 1.25,
            }}
          >
            {product.title}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 26,
              color: "#57534E",
            }}
          >
            <div style={{ display: "flex" }}>
              {`${CATEGORY_LABELS[product.category]} · ไซส์ ${product.size_label}${
                product.chest_inch ? ` · อก ${product.chest_inch}"` : ""
              }${product.length_inch ? ` · ยาว ${product.length_inch}"` : ""}`}
            </div>
            <div
              style={{
                display: "flex",
                color: "#F43F5E",
                fontWeight: 700,
              }}
            >
              {`SKU: ${product.sku}`}
            </div>
          </div>
          <div style={{ display: "flex", alignSelf: "flex-start", backgroundColor: statusColors.bg, color: statusColors.fg, padding: "8px 18px", borderRadius: 999, fontSize: 24, fontWeight: 700 }}>{statusMeta.label}</div>
        </div>
      </div>
    ),
    {
      width: 1080,
      height: 1350,
      fonts,
    },
  );

  const arrayBuffer = await image.arrayBuffer();
  return new Response(arrayBuffer, {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="dd-shop-${sku}-ig-story.png"`,
      "Cache-Control": "no-store",
    },
  });
}
