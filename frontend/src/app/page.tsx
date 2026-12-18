import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight, BedDouble, ShieldCheck, Sparkles, UtensilsCrossed, Users, Wallet,
} from "lucide-react";
import AnimatedCounter from "../components/ui/AnimatedCounter";
import { Illustration } from "../components/illustrations/Illustrations";
import { ALL_FAQS, MODULES } from "../components/marketing/data";
import PricingCards from "../components/marketing/PricingCards";
import {
  CtaBand, FaqAccordion, MarketingShell, ModuleCard, SectionHeading,
  isSignedIn, primaryCta,
} from "../components/marketing/shared";

export const metadata: Metadata = {
  title: "Trivon Stay — Smart PG Management Platform",
  description:
    "Run your entire PG from one dashboard: residents, rooms, QR food tokens, rent billing, maintenance, inventory, staff, analytics and multi-PG. 30-day free trial, plans from ₹1,499/month.",
};

const HIGHLIGHTS = [
  {
    icon: Users, chip: "bg-violet2-50 text-violet2-600",
    title: "Built for every role",
    text: "Owners, staff and residents each get their own login and view — wardens, cooks and housekeeping included.",
  },
  {
    icon: BedDouble, chip: "bg-primary-50 text-primary-700",
    title: "Bed-level operations",
    text: "Rooms and beds are the unit of everything: allocation, rent, food plans and occupancy stay accurate.",
  },
  {
    icon: ShieldCheck, chip: "bg-accent-50 text-accent-600",
    title: "Records, not registers",
    text: "Payments, gate entries, tickets and documents live in one searchable record instead of paper books.",
  },
];

const STEPS = [
  { n: "1", chip: "bg-primary text-white shadow-primary", title: "Create your account", text: "Register as a PG owner and add your property — name, address, rooms and beds. Your 30-day free trial starts immediately." },
  { n: "2", chip: "bg-accent text-white shadow-accent", title: "Add residents & set up", text: "Onboard residents into rooms, set meal plans and rent, and invite your staff. Residents get their own login." },
  { n: "3", chip: "bg-violet2-500 text-white shadow-pop", title: "Run the day-to-day", text: "Collect rent, issue food tokens, close maintenance requests and watch occupancy and collections in analytics." },
];

export default function LandingPage() {
  const signedIn = isSignedIn();
  const cta = primaryCta(signedIn);

  return (
    <MarketingShell>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-primary-100/70 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-24 top-40 h-80 w-80 rounded-full bg-accent-100/70 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-2 lg:pb-20 lg:pt-20">
          <div>
            <p className="reveal badge-saffron"><Sparkles size={13} aria-hidden /> Smart PG Management Platform</p>
            <h1 className="reveal mt-5 font-display text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-[56px]" style={{ "--stagger": 1 } as React.CSSProperties}>
              Run your entire PG from <span className="text-primary">one colourful dashboard</span>
            </h1>
            <p className="reveal mt-5 max-w-xl text-lg leading-relaxed text-textSecondary" style={{ "--stagger": 2 } as React.CSSProperties}>
              Residents, rooms, food tokens, rent billing, maintenance, inventory,
              staff and analytics — Trivon Stay replaces the registers and
              spreadsheets with one platform built for Indian co-living.
            </p>
            <div className="reveal mt-8 flex flex-wrap gap-3" style={{ "--stagger": 3 } as React.CSSProperties}>
              <Link href={cta.href} className="btn-primary btn-lg">
                {cta.label} <ArrowRight size={18} aria-hidden />
              </Link>
              <Link href="/modules" className="btn-secondary btn-lg">Explore modules</Link>
            </div>
            <dl className="reveal mt-10 grid max-w-lg grid-cols-3 gap-4" style={{ "--stagger": 4 } as React.CSSProperties}>
              <div>
                <dt className="sr-only">Modules</dt>
                <dd className="font-display text-3xl font-bold text-primary-600"><AnimatedCounter value={9} /></dd>
                <dd className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-textMuted">Modules included</dd>
              </div>
              <div>
                <dt className="sr-only">Free trial</dt>
                <dd className="font-display text-3xl font-bold text-accent-600"><AnimatedCounter value={30} suffix="-day" /></dd>
                <dd className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-textMuted">Free trial</dd>
              </div>
              <div>
                <dt className="sr-only">Starting price</dt>
                <dd className="font-display text-3xl font-bold text-violet2-600"><AnimatedCounter value={1499} prefix="₹" /></dd>
                <dd className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-textMuted">Plans from / month</dd>
              </div>
            </dl>
          </div>

          <div className="reveal relative" style={{ "--stagger": 2 } as React.CSSProperties}>
            <div className="card overflow-hidden p-4 sm:p-6">
              <Illustration name="landing" className="w-full animate-floatY" title="PG buildings managed with Trivon Stay" />
            </div>
            <div className="card absolute -left-2 top-6 flex items-center gap-2.5 px-3.5 py-2.5 shadow-pop sm:-left-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber2-50 text-amber2-600">
                <UtensilsCrossed size={17} aria-hidden />
              </span>
              <span className="text-xs font-bold leading-tight">Food tokens<br /><span className="font-semibold text-textMuted">QR-based mess entry</span></span>
            </div>
            <div className="card absolute -right-2 bottom-8 flex items-center gap-2.5 px-3.5 py-2.5 shadow-pop sm:-right-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-green2-50 text-green2-600">
                <Wallet size={17} aria-hidden />
              </span>
              <span className="text-xs font-bold leading-tight">Rent billing<br /><span className="font-semibold text-textMuted">Invoices &amp; dues in one view</span></span>
            </div>
          </div>
        </div>
      </section>

      {/* Highlights */}
      <section className="mx-auto max-w-7xl px-4 pb-4 sm:px-6" aria-label="Highlights">
        <div className="stagger grid gap-5 md:grid-cols-3">
          {HIGHLIGHTS.map((h, i) => (
            <article key={h.title} className="card-hover p-6" style={{ "--stagger": i } as React.CSSProperties}>
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl ${h.chip}`}>
                <h.icon size={20} aria-hidden />
              </span>
              <h2 className="mt-4 font-display text-lg font-bold">{h.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-textSecondary">{h.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Modules preview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading
          eyebrow="Nine modules, one platform"
          title="Everything a PG runs on"
          text="Each module is built for the daily reality of paying-guest operations — open one to see how it works in detail."
        />
        <div className="stagger mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m, i) => <ModuleCard key={m.slug} module={m} index={i} />)}
        </div>
        <div className="mt-10 text-center">
          <Link href="/modules" className="btn-secondary btn-lg">
            See all modules <ArrowRight size={17} aria-hidden />
          </Link>
        </div>
      </section>

      {/* How it works teaser */}
      <section className="border-y border-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading eyebrow="How it works" title="Live in three steps" />
          <ol className="stagger mt-12 grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.n} className="card-hover p-6" style={{ "--stagger": i } as React.CSSProperties}>
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl font-display text-lg font-bold ${s.chip}`}>{s.n}</span>
                <h3 className="mt-4 font-display text-lg font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-textSecondary">{s.text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 text-center">
            <Link href="/how-it-works" className="btn-secondary btn-lg">
              See owner, staff &amp; resident flows <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      {/* Pricing preview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading
          eyebrow="Pricing"
          title="Simple plans for every PG"
          text="Every plan starts with a 30-day free trial. Annual billing works out to two months free."
        />
        <div className="mt-14">
          <PricingCards signedIn={signedIn} compact />
        </div>
        <div className="mt-12 text-center">
          <Link href="/pricing" className="btn-secondary btn-lg">
            Compare plans in detail <ArrowRight size={17} aria-hidden />
          </Link>
        </div>
      </section>

      {/* FAQ teaser */}
      <section className="border-t border-border bg-white">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <SectionHeading eyebrow="FAQ" title="Questions, answered" />
          <div className="mt-10">
            <FaqAccordion faqs={ALL_FAQS.slice(0, 3)} defaultOpenFirst />
          </div>
          <div className="mt-8 text-center">
            <Link href="/faq" className="btn-secondary">
              Read all FAQs <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <CtaBand signedIn={signedIn} />
    </MarketingShell>
  );
}
