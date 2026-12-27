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
    <main className="min-h-screen bg-cream px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm text-stone-500">
          ← เลือกซื้อสินค้าต่อ
        </Link>
        <h1 className="mb-6 mt-2 text-3xl font-bold">ตะกร้าสินค้า</h1>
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
                  className="flex items-center justify-between gap-4 rounded-xl border bg-card p-4"
                >
                  <div>
                    <p className="text-xs text-stone-500">{product.sku}</p>
                    <h2 className="font-semibold">{product.title}</h2>
                    <p>฿{Number(product.price).toLocaleString("th-TH")}</p>
                  </div>
                  <button
                    onClick={() => remove(product.id)}
                    className="rounded-lg border px-3 py-2 text-sm"
                  >
                    นำออก
                  </button>
                </article>
              ))}
            </div>
            <div className="mt-5 flex items-center justify-between rounded-xl bg-white p-4">
              <span>รวมสินค้า</span>
              <strong>฿{total.toLocaleString("th-TH")}</strong>
            </div>
            <Link
              href="/checkout"
              className="mt-4 block rounded-xl bg-primary px-5 py-3 text-center font-medium text-white"
            >
              ไปหน้าชำระเงิน
            </Link>
          </>
        )}
        <section className="mt-10">
          <h2 className="mb-3 text-xl font-semibold">สินค้าแนะนำ</h2>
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
                  className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4"
                >
                  <div>
                    <p className="text-xs text-stone-500">{product.sku}</p>
                    <p className="font-medium">{product.title}</p>
                    <p>฿{Number(product.price).toLocaleString("th-TH")}</p>
                  </div>
                  <button
                    onClick={() => handleAdd(product)}
                    className="rounded-lg bg-primary px-3 py-2 text-sm text-white"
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
