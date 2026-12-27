"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";

interface IgStoryButtonProps {
  sku: string;
}

export default function IgStoryButton({ sku }: IgStoryButtonProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [error, setError] = useState("");

  async function handleDownload() {
    setIsDownloading(true);
    setError("");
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
    } catch {
      setError("บันทึกรูปไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleDownload}
        disabled={isDownloading}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-price-tag px-4 py-3 text-sm font-bold text-price-text transition-all hover:brightness-95 disabled:opacity-60"
      >
        {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
        <span>{isDownloading ? "กำลังสร้างภาพ..." : "บันทึกรูปป้ายราคา (IG Story)"}</span>
      </button>
      {error && <span role="alert" className="mt-1 block text-center text-xs text-rose-700">{error}</span>}
    </div>
  );
}
