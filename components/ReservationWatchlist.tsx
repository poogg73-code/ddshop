"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const WATCH_KEY = "dd-shop-back-in-stock-v1";
type WatchedProduct = { id: string; sku: string; title: string };
function readWatchlist(): WatchedProduct[] {
  try { const parsed: unknown = JSON.parse(localStorage.getItem(WATCH_KEY) ?? "[]"); return Array.isArray(parsed) ? parsed as WatchedProduct[] : []; }
  catch { return []; }
}

export function ReservationWatchlist({ id, sku, title, status, reservedUntil }: { id: string; sku: string; title: string; status: string; reservedUntil: string | null }) {
  const [watching, setWatching] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [backInStock, setBackInStock] = useState(false);
  useEffect(() => {
    setWatching(readWatchlist().some((item) => item.id === id));
    function updateClock() { setSecondsLeft(reservedUntil ? Math.max(0, Math.ceil((new Date(reservedUntil).getTime() - Date.now()) / 1000)) : 0); }
    updateClock(); const timer = window.setInterval(updateClock, 1000);
    const supabase = createClient();
    const channel = supabase.channel(`stock-watch-${id}`).on("postgres_changes", { event: "UPDATE", schema: "public", table: "products", filter: `id=eq.${id}` }, (payload) => {
      const row = payload.new as { status?: string };
      if (row.status === "available" && readWatchlist().some((item) => item.id === id)) {
        setBackInStock(true);
        if ("Notification" in window && Notification.permission === "granted") new Notification("สินค้ากลับมาพร้อมส่ง", { body: `${title} (${sku})` });
        else window.alert(`${title} (${sku}) กลับมาพร้อมส่งแล้ว`);
      }
    }).subscribe();
    return () => { window.clearInterval(timer); void supabase.removeChannel(channel); };
  }, [id, reservedUntil, sku, title]);
  if (status !== "reserved" && !backInStock) return null;
  function toggle() {
    const current = readWatchlist();
    const next = watching ? current.filter((item) => item.id !== id) : [...current.filter((item) => item.id !== id), { id, sku, title }];
    localStorage.setItem(WATCH_KEY, JSON.stringify(next)); setWatching(!watching);
    if (!watching && "Notification" in window && Notification.permission === "default") void Notification.requestPermission();
  }
  return <section className="rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="font-semibold text-amber-950">{backInStock ? "สินค้ากลับมาพร้อมส่งแล้ว" : "สินค้านี้กำลังถูกจองชั่วคราว"}</p>{status === "reserved" && <p className="mt-1 text-sm text-amber-900">เวลาจองเหลือ {String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:{String(secondsLeft % 60).padStart(2, "0")}</p>}<button type="button" onClick={toggle} className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-medium text-amber-950">{watching ? <BellRing className="h-4 w-4" /> : <Bell className="h-4 w-4" />}{watching ? "กำลังแจ้งเตือนเมื่อหลุดจอง" : "แจ้งเตือนหากหลุดจอง"}</button>{backInStock && <button type="button" onClick={() => window.location.reload()} className="ml-2 mt-3 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-white">โหลดสถานะและสั่งซื้อ</button>}</section>;
}
