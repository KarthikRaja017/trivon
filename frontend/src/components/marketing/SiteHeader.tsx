"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, X } from "lucide-react";
import Logo from "../ui/Logo";

export const NAV = [
  { href: "/modules", label: "Modules" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/faq", label: "FAQ" },
  { href: "/contact", label: "Contact" },
];

export default function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const linkCls = (href: string) =>
    `relative rounded-full px-3.5 py-2 transition-colors ${
      isActive(href)
        ? "bg-primary-50 text-primary-700"
        : "text-textSecondary hover:bg-hoverBg hover:text-primary-700"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Logo href="/" />
        <nav className="hidden items-center gap-1 text-sm font-semibold lg:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={linkCls(item.href)}
            >
              {item.label}
              {isActive(item.href) && (
                <span aria-hidden className="absolute inset-x-4 -bottom-[13px] h-0.5 rounded-full bg-primary" />
              )}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2.5">
          {!signedIn && (
            <Link href="/login" className="btn-ghost btn-sm hidden sm:inline-flex">Sign in</Link>
          )}
          <Link href={signedIn ? "/dashboard" : "/register"} className="btn-primary btn-sm">
            {signedIn ? "Dashboard" : "Start free trial"} <ArrowRight size={15} aria-hidden />
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-white text-textPrimary lg:hidden"
          >
            {open ? <X size={19} aria-hidden /> : <Menu size={19} aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="animate-fadeIn border-t border-border bg-white px-4 pb-5 pt-3 lg:hidden" aria-label="Mobile">
          <ul className="space-y-1">
            {NAV.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`flex items-center justify-between rounded-2xl px-4 py-3 font-display text-base font-bold ${
                    isActive(item.href)
                      ? "bg-primary-50 text-primary-700"
                      : "text-textPrimary hover:bg-hoverBg"
                  }`}
                >
                  {item.label}
                  <ArrowRight size={16} aria-hidden className={isActive(item.href) ? "text-primary" : "text-textMuted"} />
                </Link>
              </li>
            ))}
          </ul>
          {!signedIn && (
            <Link href="/login" className="btn-secondary mt-4 w-full">Sign in</Link>
          )}
        </nav>
      )}
    </header>
  );
}
