"use client";

import { useState } from "react";
import { Copy, KeyRound, RefreshCw, ShieldCheck, Unplug } from "lucide-react";
import type { OpenbotIngestionRun, OpenbotSettings } from "@/types/database";
import { saveOpenbotSettings } from "./actions";

type Pairing = { id: string; label: string; created_at: string; expires_at: string; revoked_at: string | null; last_used_at: string | null };
const input = "mt-1.5 min-h-11 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm outline-none focus:border-stone-500";
const dateText = (value: string | null) => value ? new Date(value).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" }) : "ยังไม่เคยเรียกใช้";

export default function OpenbotSettingsPanel({ settings, pairings, runs, origin }: { settings: OpenbotSettings; pairings: Pairing[]; runs: OpenbotIngestionRun[]; origin: string }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [label, setLabel] = useState("AUTO MACHINE");
  const [expiresDays, setExpiresDays] = useState("30");
  const [oneTimeToken, setOneTimeToken] = useState("");
  const [currentPairings, setCurrentPairings] = useState(pairings);

  async function issueToken(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setMessage(""); setOneTimeToken("");
    try {
      const response = await fetch("/api/admin/openbot/pairings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ label, expires_days: Number(expiresDays) }) });
      const result = await response.json() as { error?: string; token?: string; pairing?: Pairing };
      if (!response.ok || !result.token || !result.pairing) throw new Error(result.error || "สร้างโทเคนไม่สำเร็จ");
      setOneTimeToken(result.token); setCurrentPairings((prev) => [result.pairing!, ...prev]); setMessage("สร้างโทเคนแล้ว คัดลอกเก็บไว้บนเครื่อง AUTO MACHINE ตอนนี้ ระบบจะไม่แสดงค่านี้อีก");
    } catch (error) { setMessage(error instanceof Error ? error.message : "สร้างโทเคนไม่สำเร็จ"); }
    finally { setBusy(false); }
  }

  async function revoke(id: string) {
    if (!window.confirm("เพิกถอนการเชื่อมต่อเครื่องนี้หรือไม่? โทเคนจะหยุดทำงานทันทีและสร้างโทเคนใหม่ได้ภายหลัง")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/admin/openbot/pairings/${encodeURIComponent(id)}`, { method: "POST" });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "เพิกถอนเครื่องไม่สำเร็จ");
      setCurrentPairings((prev) => prev.map((pairing) => pairing.id === id ? { ...pairing, revoked_at: new Date().toISOString() } : pairing)); setMessage("เพิกถอนการเชื่อมต่อแล้ว");
    } catch (error) { setMessage(error instanceof Error ? error.message : "เพิกถอนเครื่องไม่สำเร็จ"); }
    finally { setBusy(false); }
  }

  async function copy(value: string) {
    await navigator.clipboard.writeText(value); setMessage("คัดลอกแล้ว");
  }

  return <div className="space-y-5">
    <form action={saveOpenbotSettings} className="space-y-5">
      <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-lg font-semibold">กติกาการรับสินค้า</h2><p className="mt-1 text-xs leading-5 text-stone-500">เครื่องอ่านค่านี้ผ่าน Config API; การเปิดระบบมีผลกับ token ทุกเครื่องทันที</p></div><label className="flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-sm"><input type="checkbox" name="enabled" defaultChecked={settings.enabled} />เปิดรับ Draft จากเครื่องที่จับคู่</label></div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-xs text-stone-600">รูปขั้นต่ำ<input className={input} type="number" name="min_images" min={1} max={8} defaultValue={settings.min_images} /></label><label className="text-xs text-stone-600">รูปสูงสุด<input className={input} type="number" name="max_images" min={1} max={8} defaultValue={settings.max_images} /></label><label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="require_price_source" defaultChecked={settings.require_price_source} />ต้องระบุแหล่งราคา (ไฟล์ราคา / กฎราคาที่ร้านกำหนด / พนักงานกรอก)</label><label className="text-xs text-stone-600">โฟลเดอร์รับงาน<input className={input} name="watch_folder" defaultValue={settings.watch_folder} maxLength={48} /></label><label className="text-xs text-stone-600">โฟลเดอร์รอตรวจ<input className={input} name="review_folder" defaultValue={settings.review_folder} maxLength={48} /></label><label className="text-xs text-stone-600">โฟลเดอร์สร้าง Draft แล้ว<input className={input} name="completed_folder" defaultValue={settings.completed_folder} maxLength={48} /></label><label className="text-xs text-stone-600">เวลารอบงาน (ไทย)<input className={input} type="time" name="schedule_local" defaultValue={settings.schedule_local} /></label></div>
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">การตั้งเวลาและชื่อโฟลเดอร์เป็นค่าที่ส่งให้ watcher อ่าน ไม่ได้ทำให้เครื่องเริ่มทำงานเองจนกว่าจะติดตั้งและเปิด watcher บน AUTO MACHINE</p>
        <button className="mt-5 rounded-xl bg-charcoal px-5 py-3 text-sm font-medium text-white">บันทึกกติกา OpenBot</button>
      </section>
    </form>

    <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"><div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-full bg-stone-100"><KeyRound className="h-5 w-5" /></span><div><h2 className="text-lg font-semibold">จับคู่ AUTO MACHINE</h2><p className="text-xs text-stone-500">โทเคนสุ่ม 256 บิต เก็บในฐานข้อมูลเป็น hash แสดงให้คัดลอกครั้งเดียว</p></div></div>
      <form onSubmit={(event) => void issueToken(event)} className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end"><label className="text-xs text-stone-600">ชื่อเครื่อง<input className={input} value={label} maxLength={80} onChange={(event) => setLabel(event.target.value)} /></label><label className="text-xs text-stone-600">อายุ (วัน)<select className={input} value={expiresDays} onChange={(event) => setExpiresDays(event.target.value)}><option value="7">7 วัน</option><option value="30">30 วัน</option><option value="60">60 วัน</option><option value="90">90 วัน</option></select></label><button disabled={busy} className="min-h-11 rounded-xl border border-stone-300 px-4 text-sm font-medium disabled:opacity-50">ออกโทเคน</button></form>
      {oneTimeToken && <div className="mt-4 rounded-xl border border-emerald-300 bg-emerald-50 p-4"><p className="text-sm font-semibold text-emerald-900">โทเคนแสดงครั้งเดียว</p><p className="mt-1 text-xs text-emerald-800">เก็บเป็น secret ในเครื่อง AUTO MACHINE ห้ามแปะในแชตหรือ commit ลง Git</p><div className="mt-3 flex gap-2"><code className="min-w-0 flex-1 break-all rounded-lg bg-white p-3 text-xs">{oneTimeToken}</code><button type="button" onClick={() => void copy(oneTimeToken)} className="rounded-lg border border-emerald-300 bg-white px-3" aria-label="คัดลอกโทเคน"><Copy className="h-4 w-4" /></button></div></div>}
      <div className="mt-5 space-y-2">{currentPairings.length ? currentPairings.map((pairing) => { const active = !pairing.revoked_at && new Date(pairing.expires_at).getTime() > Date.now(); return <article key={pairing.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 p-3"><div><p className="text-sm font-medium">{pairing.label} <span className={`ml-1 rounded-full px-2 py-0.5 text-[10px] ${active ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-500"}`}>{active ? "ใช้งานได้" : pairing.revoked_at ? "เพิกถอนแล้ว" : "หมดอายุ"}</span></p><p className="mt-1 text-xs text-stone-500">หมดอายุ {new Date(pairing.expires_at).toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short" })} · ใช้ล่าสุด {dateText(pairing.last_used_at)}</p></div>{active && <button disabled={busy} onClick={() => void revoke(pairing.id)} className="flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-2 text-xs text-rose-700 disabled:opacity-50"><Unplug className="h-3.5 w-3.5" />เพิกถอน</button>}</article>; }) : <p className="rounded-xl border border-dashed p-4 text-sm text-stone-500">ยังไม่มีเครื่องที่จับคู่</p>}</div>
    </section>

    <section className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-7"><div className="mb-4 flex items-center gap-2"><ShieldCheck className="h-5 w-5" /><h2 className="text-lg font-semibold">เชื่อมต่อและตรวจงาน</h2></div><p className="text-sm text-stone-600">Config endpoint</p><div className="mt-2 flex gap-2"><code className="min-w-0 flex-1 break-all rounded-lg bg-stone-50 p-3 text-xs">{origin}/api/openbot/v1/config</code><button type="button" onClick={() => void copy(`${origin}/api/openbot/v1/config`)} className="rounded-lg border px-3" aria-label="คัดลอก Config URL"><Copy className="h-4 w-4" /></button></div><p className="mt-3 text-xs leading-5 text-stone-500">ส่ง header <code>Authorization: Bearer &lt;token&gt;</code> ไปอ่าน config; อัปโหลด WebP ไปที่ <code>{origin}/api/openbot/v1/images</code> (multipart field <code>file</code>, <code>ingestion_key</code>, <code>image_index</code>) แล้วส่ง JSON พร้อม URL รูปไปที่ <code>{origin}/api/admin/products/drafts</code> แนบ <code>price_source</code> เป็น <code>price_file</code>, <code>store_rule</code> หรือ <code>staff_entered</code> ทุกคำขอสร้างได้เฉพาะ Draft; ปุ่ม Publish ยังต้องให้คนกดในหลังบ้าน</p><div className="mt-4 space-y-2">{runs.length ? runs.map((run) => <article key={run.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 p-3"><div><p className="text-sm font-medium">{run.sku || "ไม่มี SKU"} · {run.status}</p><p className="text-xs text-stone-500">{run.message || ""}</p></div><time className="text-xs text-stone-500">{dateText(run.created_at)}</time></article>) : <p className="rounded-xl border border-dashed p-4 text-sm text-stone-500">ยังไม่มีประวัติรับงาน</p>}</div><button type="button" onClick={() => window.location.reload()} className="mt-4 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs"><RefreshCw className="h-3.5 w-3.5" />รีเฟรชประวัติ</button></section>
    {message && <p role="status" className="fixed bottom-4 right-4 z-50 max-w-md rounded-xl border border-stone-200 bg-white p-4 text-sm shadow-lg">{message}</p>}
  </div>;
}
