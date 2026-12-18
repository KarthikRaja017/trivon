import React from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, Check, ChevronDown } from "lucide-react";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import { Illustration } from "../illustrations/Illustrations";
import type { Faq, ModuleInfo } from "./data";

/** Server shell for every public marketing page: header + footer + auth-aware CTA. */
export function MarketingShell({ children }: { children: React.ReactNode }) {
  const signedIn = Boolean(cookies().get("trivon_access_token")?.value);
  return (
    <div className="min-h-screen bg-background font-sans text-textPrimary">
      <SiteHeader signedIn={signedIn} />
      <main>{children}</main>
      <SiteFooter signedIn={signedIn} />
    </div>
  );
}

export function isSignedIn() {
  return Boolean(cookies().get("trivon_access_token")?.value);
}

export function primaryCta(signedIn: boolean) {
  return signedIn
    ? { href: "/dashboard", label: "Open dashboard" }
    : { href: "/register", label: "Start 30-day free trial" };
}

export function SectionHeading({
  eyebrow, title, text, align = "center",
}: { eyebrow: string; title: React.ReactNode; text?: string; align?: "center" | "left" }) {
  const wrap = align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl";
  return (
    <div className={wrap}>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">{title}</h2>
      {text && <p className="mt-3 leading-relaxed text-textSecondary">{text}</p>}
    </div>
  );
}

/** Compact page hero used by inner marketing pages. */
export function PageHero({
  eyebrow, title, text, children,
}: { eyebrow: string; title: React.ReactNode; text: string; children?: React.ReactNode }) {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -left-32 -top-10 h-72 w-72 rounded-full bg-primary-100/70 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-24 top-16 h-72 w-72 rounded-full bg-accent-100/70 blur-3xl" />
      <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-12 sm:px-6 lg:pt-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="reveal badge-saffron">{eyebrow}</p>
          <h1
            className="reveal mt-5 font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl"
            style={{ "--stagger": 1 } as React.CSSProperties}
          >
            {title}
          </h1>
          <p
            className="reveal mx-auto mt-4 max-w-2xl text-lg leading-relaxed text-textSecondary"
            style={{ "--stagger": 2 } as React.CSSProperties}
          >
            {text}
          </p>
          {children}
        </div>
      </div>
    </section>
  );
}

export function ModuleCard({ module: m, index = 0 }: { module: ModuleInfo; index?: number }) {
  return (
    <Link
      href={`/modules/${m.slug}`}
      style={{ "--stagger": index % 3 } as React.CSSProperties}
      className="card-hover group flex flex-col overflow-hidden focus-visible:outline-none"
      aria-label={`${m.name} — learn more`}
    >
      <div className="px-6 pt-5">
        <Illustration
          name={m.illustration}
          className="mx-auto h-36 w-full max-w-[220px] transition-transform duration-300 group-hover:scale-[1.04]"
          title={m.name}
        />
      </div>
      <div className="flex flex-1 flex-col p-6 pt-2">
        <span className={`badge self-start ${m.chip}`}>{m.name}</span>
        <p className="mt-3 flex-1 text-sm leading-relaxed text-textSecondary">{m.blurb}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-primary-700">
          Explore module
          <ArrowRight size={15} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  );
}

export function FaqAccordion({ faqs, defaultOpenFirst = false }: { faqs: Faq[]; defaultOpenFirst?: boolean }) {
  return (
    <div className="space-y-3">
      {faqs.map((f, i) => (
        <details
          key={f.q}
          open={defaultOpenFirst && i === 0}
          className="card group px-6 py-4 transition-shadow open:shadow-card-hover"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-base font-bold marker:hidden [&::-webkit-details-marker]:hidden">
            {f.q}
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700 transition-transform duration-300 group-open:rotate-180">
              <ChevronDown size={16} aria-hidden />
            </span>
          </summary>
          <p className="mt-2 pr-10 text-sm leading-relaxed text-textSecondary">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function CtaBand({ signedIn, title, text }: { signedIn: boolean; title?: string; text?: string }) {
  const cta = primaryCta(signedIn);
  return (
    <section className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6">
      <div className="card relative overflow-hidden bg-[linear-gradient(135deg,#FFF3E8,#E6F7F7)] px-6 py-12 text-center sm:px-10">
        <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-primary-100/80 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-accent-100/80 blur-3xl" />
        <div className="relative">
          <h2 className="mx-auto max-w-xl font-display text-3xl font-bold tracking-tight">
            {title ?? "Ready to run your PG the smart way?"}
          </h2>
          <p className="mx-auto mt-3 max-w-md text-textSecondary">
            {text ?? "Set up your property today and use Trivon free for 30 days — no card needed to register."}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href={cta.href} className="btn-primary btn-lg">
              {cta.label} <ArrowRight size={18} aria-hidden />
            </Link>
            <Link href="/contact" className="btn-secondary btn-lg">Book a demo</Link>
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-1.5 text-xs font-semibold text-textSecondary">
            {["30-day free trial", "No card to register", "Plans from ₹1,499/month"].map((t) => (
              <li key={t} className="flex items-center gap-1.5">
                <Check size={13} strokeWidth={3} aria-hidden className="text-green2-600" /> {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
