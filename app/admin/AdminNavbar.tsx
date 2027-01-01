"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { UserRole } from "@/types/database";

export function AdminNavbar({ role }: { role: UserRole | null }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin/setup-2fa") || pathname.startsWith("/admin/verify-2fa")) return null;

  const links = [
    { href: "/admin", label: "ภาพรวมร้าน" },
    { href: "/admin/products", label: "จัดการสินค้า" },
    { href: "/admin/orders", label: "จัดการออเดอร์" },
    ...(role === "admin" ? [
      { href: "/admin/staff", label: "จัดการพนักงาน" },
      { href: "/admin/settings", label: "ตั้งค่าร้าน" },
      { href: "/admin/settings/openbot", label: "OpenBot" },
      { href: "/admin/finance", label: "การเงิน" },
      { href: "/admin/accounting", label: "บัญชี" },
      { href: "/admin/tax", label: "ภาษี" },
    ] : []),
  ];

  return <header className="border-b border-stone-200 bg-white shadow-sm"><nav aria-label="เมนูหลังบ้าน" className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3 sm:px-6"><Link href="/" className="mr-2 font-bold text-charcoal">DD SHOP</Link>{links.map((link) => <Link key={link.href} href={link.href} className={`rounded-full px-3 py-2 text-sm transition-colors ${pathname === link.href ? "bg-primary text-white" : "text-stone-600 hover:bg-stone-100 hover:text-charcoal"}`}>{link.label}</Link>)}<Link href="/" className="ml-auto rounded-full border border-stone-200 px-3 py-2 text-sm text-stone-600 hover:bg-stone-50">กลับหน้าร้าน</Link></nav></header>;
}
