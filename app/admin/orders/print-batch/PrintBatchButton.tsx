"use client";
export function PrintBatchButton() { return <button type="button" onClick={() => window.print()} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white print:hidden">พิมพ์ทั้งหมด</button>; }
