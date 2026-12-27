"use client";

import { useState } from "react";
import { STATUS_META, formatPrice } from "@/lib/product-labels";
import type { ProductStatus } from "@/types/database";

interface ProductGalleryProps {
  images: string[];
  title: string;
  price: number;
  status: ProductStatus;
}

export default function ProductGallery({
  images,
  title,
  price,
  status,
}: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const safeImages = images.length > 0 ? images : [];
  const activeImage = safeImages[activeIndex] ?? safeImages[0];
  const statusMeta = STATUS_META[status];

  return (
    <div className="space-y-3">
      <div className="relative aspect-[3/4] w-full rounded-2xl overflow-hidden bg-stone-100 border border-stone-200/80 shadow-xs">
        {activeImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={activeImage}
            alt={`${title} รูปที่ ${activeIndex + 1}`}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-sm text-stone-400">
            ไม่มีรูปภาพสินค้า
          </div>
        )}

        {/* Signature Yellow Price Tag */}
        <div className="absolute top-4 left-4 rounded-xl bg-price-tag text-price-text font-bold text-lg sm:text-xl px-3.5 py-1.5 shadow-md">
          {formatPrice(price)}
        </div>

        {status !== "available" && (
          <div className="absolute top-4 right-4">
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold shadow-sm ${statusMeta.badgeClass}`}
            >
              {statusMeta.label}
            </span>
          </div>
        )}
      </div>

      {safeImages.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {safeImages.map((imgUrl, idx) => (
            <button
              key={`${imgUrl}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`relative w-16 h-20 sm:w-20 sm:h-24 shrink-0 rounded-xl overflow-hidden border-2 transition-all cursor-pointer ${
                idx === activeIndex
                  ? "border-primary ring-2 ring-primary/20"
                  : "border-stone-200 opacity-75 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imgUrl}
                alt={`${title} thumbnail ${idx + 1}`}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
