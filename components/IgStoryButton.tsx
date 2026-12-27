"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";

interface IgStoryButtonProps {
  sku: string;
}

export default function IgStoryButton({ sku }: IgStoryButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);
    try {
      const response = await fetch(
        `/p/${encodeURIComponent(sku)}/story-image`,
      );
      if (!response.ok) {
        throw new Error("Failed to generate story image");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `dd-shop-${sku}-ig-story.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={isDownloading}
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-price-tag hover:brightness-95 disabled:opacity-60 text-price-text font-bold text-sm px-4 py-3 transition-all cursor-pointer"
    >
      {isDownloading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Download className="w-4 h-4" />
      )}
      <span>
        {isDownloading
          ? "กำลังสร้างภาพ..."
          : "ดาวน์โหลดรูปป้ายเหลือง IG Story (1080×1350)"}
      </span>
    </button>
  );
}
