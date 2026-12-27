"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingBag, Share2 } from "lucide-react";
import { readCart, writeCart } from "@/lib/cart";
import type { ProductStatus } from "@/types/database";

export function ProductBuyButton({ productId, sku, status, compact = false }: { productId: string; sku: string; status: ProductStatus; compact?: boolean }) {
  const router = useRouter();
  const [notice, setNotice] = useState("");
  const available = status === "available";
  function addToCart() {
    if (!available) return;
    const cart = readCart();
    if (!cart.some((line) => line.productId === productId)) writeCart([...cart, { productId, quantity: 1 }]);
    setNotice("เพิ่มลงตะกร้าแล้ว");
    router.push("/cart");
  }
  return <div className={compact ? "min-w-0 flex-1" : "w-full"}><button type="button" onClick={addToCart} disabled={!available} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3.5 font-semibold text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:bg-stone-300"><ShoppingBag className={compact ? "h-4 w-4" : "h-5 w-5"} />{available ? compact ? "ใส่ตะกร้า" : "ใส่ตะกร้าและไปชำระเงิน" : status === "reserved" ? "กำลังติดจอง" : "ขายแล้ว"}</button>{notice && <span className="sr-only" role="status">{notice}</span>}</div>;
}

export function ShareProductButton({ sku, title }: { sku: string; title: string }) {
  const [message, setMessage] = useState("");
  async function share() {
    const url = `${window.location.origin}/p/${encodeURIComponent(sku)}`;
    try {
      if (navigator.share) await navigator.share({ title, text: `${title} จาก DD SHOP`, url });
      else { await navigator.clipboard.writeText(url); setMessage("คัดลอกลิงก์แล้ว"); }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setMessage("แชร์ไม่สำเร็จ ลองคัดลอกลิงก์จากแถบที่อยู่");
    }
  }
  return <div><button type="button" onClick={share} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-medium text-charcoal hover:bg-stone-50"><Share2 className="h-4 w-4" />แชร์ลิงก์สินค้า</button>{message && <p role="status" className="mt-1 text-center text-xs text-stone-500">{message}</p>}</div>;
}
