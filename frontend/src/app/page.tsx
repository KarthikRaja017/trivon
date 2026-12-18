import React from "react";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  ArrowRight, Check, IndianRupee, Sparkles, UtensilsCrossed, Wallet,
} from "lucide-react";
import Logo from "../components/ui/Logo";
import AnimatedCounter from "../components/ui/AnimatedCounter";
import { Illustration, type IllustrationName } from "../components/illustrations/Illustrations";

const MODULES: { name: string; blurb: string; illustration: IllustrationName; chip: string }[] = [
  { name: "Residents & Rooms", blurb: "Onboarding, room and bed allocation, documents and resident profiles in one record.", illustration: "community", chip: "bg-violet2-50 text-violet2-600" },
  { name: "Food & Tokens", blurb: "Meal plans, daily menus and QR food tokens so the mess runs without registers.", illustration: "food", chip: "bg-amber2-50 text-amber2-600" },
  { name: "Billing & Payments", blurb: "Rent invoices, deposits, dues tracking and payment records for every resident.", illustration: "billing", chip: "bg-green2-50 text-green2-600" },
  { name: "Maintenance", blurb: "Raise, assign and track repair requests and cleaning schedules to closure.", illustration: "maintenance", chip: "bg-blue2-50 text-blue2-600" },
  { name: "Inventory", blurb: "Beds, furniture and grocery stock with allocation and damage tracking.", illustration: "inventory", chip: "bg-accent-50 text-accent-600" },
  { name: "Security", blurb: "Gate entries, visitor logs and access records for a safer property.", illustration: "security", chip: "bg-blue2-50 text-blue2-600" },
  { name: "Staff", blurb: "Staff profiles, attendance and salary records for your on-ground team.", illustration: "staff", chip: "bg-primary-50 text-primary-700" },
  { name: "Analytics", blurb: "Occupancy, collections and expense insights to run the PG on numbers.", illustration: "analytics", chip: "bg-violet2-50 text-violet2-600" },
  { name: "Multi-PG Portfolio", blurb: "Run several properties from one account and switch between them instantly.", illustration: "portfolio", chip: "bg-green2-50 text-green2-600" },
];

const PLANS = [
  {
    name: "Starter", price: "₹1,499", period: "/month",
    tagline: "For a single PG getting organised.",
    features: ["Resident, room & bed management", "Food menu & token system", "Rent billing & dues tracking", "Maintenance requests"],
    cta: "Start free trial", featured: false,
  },
  {
    name: "Professional", price: "₹3,499", period: "/month",
    tagline: "For growing PGs that want every module.",
    features: ["Everything in Starter", "Inventory & grocery management", "Staff & salary records", "Analytics & financial reports", "Notifications desk"],
    cta: "Start free trial", featured: true,
  },
  {
    name: "Enterprise", price: "Custom", period: "",
    tagline: "For multi-property operators and chains.",
    features: ["Everything in Professional", "Multi-PG portfolio management", "Security & access records", "Priority onboarding support"],
    cta: "Talk to us", featured: false,
  },
];

const FAQS = [
  { q: "How does the free trial work?", a: "Create your owner account and set up your PG — you get 30 days to use Trivon before choosing a plan. No card is needed to register." },
  { q: "Can residents use Trivon too?", a: "Yes. Residents get their own login to see meal plans and tokens, rent invoices and maintenance updates for their stay." },
  { q: "I run more than one PG. Can I manage them together?", a: "Yes — the multi-PG portfolio lets you switch between properties from one owner account and see each property's operations separately." },
  { q: "What do I need to get started?", a: "Just your PG details — name, address, rooms and beds. You can add residents and start billing, food tokens and maintenance from day one." },
];

export default function LandingPage() {
  const signedIn = Boolean(cookies().get("trivon_access_token")?.value);
  const primaryCta = signedIn
    ? { href: "/dashboard", label: "Open dashboard" }
    : { href: "/register", label: "Start 30-day free trial" };

  return (
    <div className="min-h-screen bg-background font-sans text-textPrimary">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Logo href="/" />
          <nav className="hidden items-center gap-7 text-sm font-semibold text-textSecondary md:flex" aria-label="Landing">
            <a href="#modules" className="hover:text-primary-700">Modules</a>
            <a href="#how" className="hover:text-primary-700">How it works</a>
            <a href="#pricing" className="hover:text-primary-700">Pricing</a>
            <a href="#faq" className="hover:text-primary-700">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
            {!signedIn && <Link href="/login" className="btn-ghost btn-sm">Sign in</Link>}
            <Link href={primaryCta.href} className="btn-primary btn-sm">
              {signedIn ? "Dashboard" : "Start free trial"} <ArrowRight size={15} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-primary-100/70 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-24 top-40 h-80 w-80 rounded-full bg-accent-100/70 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-2 lg:pb-24 lg:pt-20">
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
              <Link href={primaryCta.href} className="btn-primary btn-lg">
                {primaryCta.label} <ArrowRight size={18} aria-hidden />
              </Link>
              <a href="#pricing" className="btn-secondary btn-lg">See pricing</a>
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

      {/* Modules */}
      <section id="modules" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Nine modules, one platform</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Everything a PG runs on</h2>
          <p className="mt-3 text-textSecondary">Each module is built for the daily reality of paying-guest operations — not adapted from generic software.</p>
        </div>
        <div className="stagger mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m, i) => (
            <article key={m.name} className="card-hover group overflow-hidden" style={{ "--stagger": i % 3 } as React.CSSProperties}>
              <div className="px-6 pt-5">
                <Illustration name={m.illustration} className="mx-auto h-36 w-full max-w-[220px] transition-transform duration-300 group-hover:scale-[1.04]" title={m.name} />
              </div>
              <div className="p-6 pt-2">
                <span className={`badge ${m.chip}`}>{m.name}</span>
                <p className="mt-3 text-sm leading-relaxed text-textSecondary">{m.blurb}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-20 border-y border-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">How it works</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Live in three steps</h2>
          </div>
          <ol className="stagger mt-12 grid gap-5 md:grid-cols-3">
            {[
              { n: "1", chip: "bg-primary text-white shadow-primary", title: "Create your account", text: "Register as a PG owner and add your property — name, address, rooms and beds. Your 30-day free trial starts immediately." },
              { n: "2", chip: "bg-accent text-white shadow-accent", title: "Add residents & set up", text: "Onboard residents into rooms, set meal plans and rent, and invite your staff. Residents get their own login." },
              { n: "3", chip: "bg-violet2-500 text-white shadow-pop", title: "Run the day-to-day", text: "Collect rent, issue food tokens, close maintenance requests and watch occupancy and collections in analytics." },
            ].map((s, i) => (
              <li key={s.n} className="card-hover p-6" style={{ "--stagger": i } as React.CSSProperties}>
                <span className={`flex h-11 w-11 items-center justify-center rounded-2xl font-display text-lg font-bold ${s.chip}`}>{s.n}</span>
                <h3 className="mt-4 font-display text-lg font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-textSecondary">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow">Pricing</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Simple plans for every PG</h2>
          <p className="mt-3 text-textSecondary">Every plan starts with a 30-day free trial. Pick the plan that fits your property when the trial ends.</p>
        </div>
        <div className="stagger mx-auto mt-12 grid max-w-5xl items-stretch gap-5 lg:grid-cols-3">
          {PLANS.map((plan, i) => (
            <article
              key={plan.name}
              style={{ "--stagger": i } as React.CSSProperties}
              className={plan.featured
                ? "relative flex flex-col rounded-card border-2 border-primary bg-white p-7 shadow-card-hover lg:-my-3 lg:py-10"
                : "card-hover flex flex-col p-7"}
            >
              {plan.featured && (
                <span className="badge-saffron absolute -top-3 left-1/2 -translate-x-1/2 shadow-sm">Most popular</span>
              )}
              <h3 className="font-display text-lg font-bold">{plan.name}</h3>
              <p className="mt-1 text-sm text-textSecondary">{plan.tagline}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className={`font-display text-4xl font-bold tracking-tight ${plan.featured ? "text-primary-600" : ""}`}>{plan.price}</span>
                {plan.period && <span className="text-sm font-semibold text-textMuted">{plan.period}</span>}
              </p>
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${plan.featured ? "bg-primary-50 text-primary-700" : "bg-accent-50 text-accent-600"}`}>
                      <Check size={12} strokeWidth={3} aria-hidden />
                    </span>
                    <span className="text-textSecondary">{f}</span>
                  </li>
                ))}
              </ul>
              <Link
                href={plan.name === "Enterprise" ? "/register" : primaryCta.href}
                className={`${plan.featured ? "btn-primary" : "btn-secondary"} mt-7 w-full`}
              >
                {plan.cta}
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-8 flex items-center justify-center gap-1.5 text-center text-sm text-textMuted">
          <IndianRupee size={15} aria-hidden /> Prices in INR, billed monthly per property. Enterprise pricing is customised to your portfolio.
        </p>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 border-t border-border bg-white">
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <p className="eyebrow">FAQ</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight">Questions, answered</h2>
          </div>
          <div className="mt-10 space-y-3">
            {FAQS.map((f) => (
              <details key={f.q} className="card group px-6 py-4 open:shadow-card-hover">
                <summary className="cursor-pointer list-none font-display text-base font-bold marker:hidden">
                  {f.q}
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-textSecondary">{f.a}</p>
              </details>
            ))}
          </div>
          <div className="card mt-12 overflow-hidden bg-[linear-gradient(135deg,#FFF3E8,#E6F7F7)] p-8 text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight">Ready to run your PG the smart way?</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-textSecondary">Set up your property today and use Trivon free for 30 days.</p>
            <Link href={primaryCta.href} className="btn-primary btn-lg mt-6">
              {primaryCta.label} <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row sm:px-6">
          <Logo href="/" />
          <p className="text-xs text-textMuted">© {new Date().getFullYear()} Trivon Stay by Orynez. Smart PG management platform.</p>
          <nav className="flex gap-5 text-sm font-semibold text-textSecondary" aria-label="Footer">
            <a href="#modules" className="hover:text-primary-700">Modules</a>
            <a href="#pricing" className="hover:text-primary-700">Pricing</a>
            <Link href="/login" className="hover:text-primary-700">Sign in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
