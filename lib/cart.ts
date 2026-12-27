import type { Product } from "@/types/database";

export type CartLine = { productId: string; quantity: 1 };
const CART_KEY = "dd-shop-cart-v1";

export function readCart(): CartLine[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CART_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const valid: CartLine[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item.productId === "string" &&
        item.quantity === 1 &&
        !seen.has(item.productId)
      ) {
        seen.add(item.productId);
        valid.push({ productId: item.productId, quantity: 1 });
      }
    }
    return valid;
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]) {
  localStorage.setItem(CART_KEY, JSON.stringify(lines));
}

export function addToCart(
  current: CartLine[],
  product: Pick<Product, "id" | "status">,
): { lines: CartLine[]; added: boolean; reason?: string } {
  if (product.status !== "available") {
    return {
      lines: current,
      added: false,
      reason: "สินค้านี้ถูกจองหรือขายไปแล้ว",
    };
  }
  if (current.some((line) => line.productId === product.id)) {
    return {
      lines: current,
      added: false,
      reason: "สินค้านี้อยู่ในตะกร้าแล้ว",
    };
  }
  const next: CartLine[] = [...current, { productId: product.id, quantity: 1 }];
  writeCart(next);
  return { lines: next, added: true };
}
