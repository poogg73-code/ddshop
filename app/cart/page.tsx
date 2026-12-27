"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Product } from "@/types/database";
import { addToCart, readCart, writeCart, type CartLine } from "@/lib/cart";
import { createClient } from "@/lib/supabase/client";
import { PUBLIC_PRODUCT_COLUMNS } from "@/lib/public-products";

export default function CartPage() {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [available, setAvailable] = useState<Product[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    const initial = readCart();
    const supabase = createClient();
    void Promise.all([
      initial.length
        ? supabase
            .from("products")
            .select(PUBLIC_PRODUCT_COLUMNS)
            .in(
              "id",
              initial.map((line) => line.productId),
            )
            .returns<Product[]>()
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from("products")
        .select(PUBLIC_PRODUCT_COLUMNS)
        .eq("status", "available")
        .order("created_at", { ascending: false })
        .limit(30)
        .returns<Product[]>(),
    ]).then(([cartResult, availableResult]) => {
      if (cartResult.error || availableResult.error) {
        setError("โหลดสินค้าไม่สำเร็จ");
      }

      const fetchedCartProducts = cartResult.data ?? [];
      const availableCartProducts = fetchedCartProducts.filter(
        (product) => product.status === "available",
      );
      const validLines = availableCartProducts.map((product) => ({
        productId: product.id,
        quantity: 1 as const,
      }));

      if (validLines.length !== initial.length) {
        writeCart(validLines);
        if (fetchedCartProducts.length > availableCartProducts.length) {
          setError("มีสินค้าบางรายการถูกจองหรือขายไปแล้ว ระบบได้นำออกจากตะกร้าให้อัตโนมัติ");
        }
      }

      setLines(validLines);
      setProducts(availableCartProducts);
      setAvailable(availableResult.data ?? []);
    });
  }, []);

  function remove(id: string) {
    const next = lines.filter((line) => line.productId !== id);
    setLines(next);
    writeCart(next);
    setProducts((current) => current.filter((product) => product.id !== id));
  }

  function handleAdd(product: Product) {
    const result = addToCart(lines, product);
    if (!result.added) {
      if (result.reason) setError(result.reason);
      return;
    }
    setError("");
    setLines(result.lines);
    setProducts((current) => [...current, product]);
  }

  const total = products.reduce((sum, product) => sum + Number(product.price), 0);

  return (
    <main className="min-h-screen bg-cream px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <Link href="/" className="text-[11px] uppercase tracking-[.12em] text-stone-500 hover:text-charcoal">
          ← เลือกซื้อสินค้าต่อ
        </Link>
        <p className="mt-8 text-[9px] uppercase tracking-[.24em] text-stone-500">YOUR EDIT · DD SHOP</p><h1 className="mb-7 mt-2 font-display text-4xl font-medium tracking-[-.05em] text-charcoal">ตะกร้าสินค้า</h1>
        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-rose-700">
            {error}
          </p>
        )}
        {lines.length > 0 && (
          <>
            <div className="space-y-3">
              {products.map((product) => (
                <article
                  key={product.id}
                  className="flex items-center justify-between gap-4 rounded-2xl border border-stone-200/70 bg-white/80 p-4 sm:p-5"
                >
                  <div>
                    <p className="text-[9px] uppercase tracking-[.15em] text-stone-500">{product.sku}</p>
                    <h2 className="mt-1 font-medium text-charcoal">{product.title}</h2>
                    <p className="mt-1 text-sm">฿{Number(product.price).toLocaleString("th-TH")}</p>
                  </div>
                  <button
                    onClick={() => remove(product.id)}
                    className="rounded-full border border-stone-300 px-3.5 py-2 text-xs text-stone-600 hover:bg-cream"
                  >
                    นำออก
                  </button>
                </article>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between rounded-2xl border border-stone-200/70 bg-white/80 p-5">
              <span>รวมสินค้า</span>
              <strong>฿{total.toLocaleString("th-TH")}</strong>
            </div>
            <Link
              href="/checkout"
              className="mt-4 block rounded-full bg-charcoal px-5 py-3.5 text-center text-sm font-medium text-white transition hover:bg-stone-700"
            >
              ไปหน้าชำระเงิน
            </Link>
          </>
        )}
        <section className="mt-10">
          <h2 className="mb-3 font-display text-2xl font-medium tracking-tight">สินค้าแนะนำ <span className="ml-1 text-sm font-normal text-stone-500">/ More to love</span></h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {available
              .filter(
                (product) =>
                  product.status === "available" &&
                  !lines.some((line) => line.productId === product.id),
              )
              .map((product) => (
                <article
                  key={product.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/70 bg-white/80 p-4"
                >
                  <div>
                    <p className="text-xs text-stone-500">{product.sku}</p>
                    <p className="font-medium">{product.title}</p>
                    <p>฿{Number(product.price).toLocaleString("th-TH")}</p>
                  </div>
                  <button
                    onClick={() => handleAdd(product)}
                    className="rounded-full bg-charcoal px-4 py-2 text-xs text-white"
                  >
                    ใส่ตะกร้า
                  </button>
                </article>
              ))}
          </div>
        </section>
      </div>
    </main>
  );
}
