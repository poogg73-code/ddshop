import { ImageResponse } from "next/og";
import { createPublicClient } from "@/lib/supabase/public";
import { loadPromptFont } from "@/lib/og-font";
import {
  CATEGORY_LABELS,
  STYLE_META,
  formatPrice,
} from "@/lib/product-labels";
import type { Product } from "@/types/database";
import { PUBLIC_PRODUCT_COLUMNS } from "@/lib/public-products";

export const alt = "DD SHOP Product Card";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ sku: string }>;
}) {
  const { sku: rawSku } = await params;
  const sku = decodeURIComponent(rawSku);

  const supabase = createPublicClient();
  const [{ data: product }, fontBold] = await Promise.all([
    supabase.from("products").select(PUBLIC_PRODUCT_COLUMNS).eq("sku", sku).single<Omit<Product, "reserved_by" | "created_by">>(),
    loadPromptFont(700),
  ]);

  const fonts = fontBold
    ? [{ name: "Prompt", data: fontBold, style: "normal" as const, weight: 700 as const }]
    : undefined;

  if (!product) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#FAF8F5",
            color: "#292524",
            fontSize: 44,
            fontWeight: 700,
          }}
        >
          DD SHOP · ddshop.qd-service.app
        </div>
      ),
      { ...size, fonts },
    );
  }

  const styleMeta = STYLE_META[product.style];
  const coverImage = product.images?.[0];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          backgroundColor: "#FAF8F5",
          padding: 40,
          gap: 36,
          fontFamily: fontBold ? "Prompt" : "sans-serif",
        }}
      >
        {/* Left: Product Photo */}
        <div
          style={{
            width: 440,
            height: 550,
            display: "flex",
            borderRadius: 28,
            overflow: "hidden",
            backgroundColor: "#FFFFFF",
            border: "2px solid #E7E5E4",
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
                color: "#78716C",
                fontSize: 28,
              }}
            >
              DD SHOP
            </div>
          )}
        </div>

        {/* Right: Details & Signature Yellow Price Tag */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            paddingTop: 10,
            paddingBottom: 10,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div
                style={{
                  display: "flex",
                  backgroundColor: styleMeta.bgHex,
                  color: styleMeta.textHex,
                  padding: "8px 18px",
                  borderRadius: 999,
                  fontSize: 22,
                  fontWeight: 700,
                }}
              >
                {styleMeta.label}
              </div>
              <div
                style={{
                  display: "flex",
                  backgroundColor: "#FFFFFF",
                  color: "#57534E",
                  border: "1px solid #E7E5E4",
                  padding: "8px 18px",
                  borderRadius: 999,
                  fontSize: 22,
                  fontWeight: 700,
                }}
              >
                {CATEGORY_LABELS[product.category]}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                fontSize: 44,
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
                fontSize: 26,
                color: "#57534E",
              }}
            >
              {`ไซส์ ${product.size_label}${
                product.chest_inch ? ` · อก ${product.chest_inch}"` : ""
              }${product.length_inch ? ` · ยาว ${product.length_inch}"` : ""}`}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "space-between",
            }}
          >
            {/* Signature Yellow Price Tag */}
            <div
              style={{
                display: "flex",
                backgroundColor: "#FACC15",
                color: "#1C1917",
                padding: "16px 34px",
                borderRadius: 20,
                fontSize: 56,
                fontWeight: 700,
                boxShadow: "0 8px 20px rgba(28, 25, 23, 0.12)",
              }}
            >
              {formatPrice(product.price)}
            </div>

            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 4,
              }}
            >
              <div
                style={{
                  display: "flex",
                  fontSize: 22,
                  fontWeight: 700,
                  color: "#F43F5E",
                }}
              >
                ddshop.qd-service.app
              </div>
              <div
                style={{
                  display: "flex",
                  fontSize: 20,
                  color: "#78716C",
                }}
              >
                {`SKU: ${product.sku}`}
              </div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size, fonts },
  );
}
