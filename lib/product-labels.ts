import type {
  ProductCategory,
  ProductSizeLabel,
  ProductStatus,
  ProductStyle,
} from "@/types/database";

export const STYLE_META: Record<
  ProductStyle,
  { label: string; badgeClass: string; bgHex: string; textHex: string }
> = {
  korean: {
    label: "สไตล์เกาหลี",
    badgeClass: "bg-badge-kr-bg text-badge-kr-text",
    bgHex: "#FCE7F3",
    textHex: "#BE185D",
  },
  japanese: {
    label: "สไตล์ญี่ปุ่น",
    badgeClass: "bg-badge-jp-bg text-badge-jp-text",
    bgHex: "#DCFCE7",
    textHex: "#15803D",
  },
  chinese: {
    label: "สไตล์จีน",
    badgeClass: "bg-badge-cn-bg text-badge-cn-text",
    bgHex: "#FFEDD5",
    textHex: "#C2410C",
  },
};

export const CATEGORY_LABELS: Record<ProductCategory, string> = {
  dress: "เดรส",
  top: "เสื้อ",
  skirt: "กระโปรง",
  pants: "กางเกง",
  outerwear: "เสื้อคลุม",
};

export const SIZE_OPTIONS: ProductSizeLabel[] = ["F", "S", "M", "L", "XL"];

export const STATUS_META: Record<
  ProductStatus,
  { label: string; badgeClass: string }
> = {
  draft: {
    label: "รอตรวจสอบ",
    badgeClass: "bg-violet-100 text-violet-800",
  },
  available: {
    label: "พร้อมส่ง",
    badgeClass: "bg-emerald-100 text-emerald-800",
  },
  reserved: {
    label: "กำลังจอง",
    badgeClass: "bg-amber-100 text-amber-800",
  },
  sold: {
    label: "ขายแล้ว",
    badgeClass: "bg-stone-200 text-stone-600",
  },
};

export function formatPrice(price: number): string {
  return `฿${price.toLocaleString("th-TH")}`;
}
