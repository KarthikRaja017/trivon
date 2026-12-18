import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Users } from "lucide-react";
import { Illustration } from "../../../components/illustrations/Illustrations";
import { MODULES, moduleBySlug } from "../../../components/marketing/data";
import {
  CtaBand, MarketingShell, SectionHeading, isSignedIn, primaryCta,
} from "../../../components/marketing/shared";

/** Header CTA depends on the auth cookie, like the other marketing pages. */
export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return MODULES.map((m) => ({ slug: m.slug }));
}

export function generateMetadata({ params }: { params: { slug: string } }): Metadata {
  const m = moduleBySlug(params.slug);
  if (!m) return { title: "Module not found — Trivon Stay" };
  return {
    title: `${m.name} — Trivon Stay PG Management`,
    description: m.blurb,
  };
}

export default function ModuleDetailPage({ params }: { params: { slug: string } }) {
  const m = moduleBySlug(params.slug);
  if (!m) notFound();

  const signedIn = isSignedIn();
  const cta = primaryCta(signedIn);
  const idx = MODULES.findIndex((x) => x.slug === m.slug);
  const prev = MODULES[(idx - 1 + MODULES.length) % MODULES.length];
  const next = MODULES[(idx + 1) % MODULES.length];
  const others = MODULES.filter((x) => x.slug !== m.slug);

  return (
    <MarketingShell>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -left-32 top-6 h-72 w-72 rounded-full bg-primary-100/70 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-24 top-32 h-72 w-72 rounded-full bg-accent-100/70 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-4 pb-14 pt-10 sm:px-6 lg:pt-14">
          <nav aria-label="Breadcrumb" className="reveal flex items-center gap-2 text-sm font-semibold text-textSecondary">
            <Link href="/modules" className="inline-flex items-center gap-1.5 hover:text-primary-700">
              <ArrowLeft size={15} aria-hidden /> All modules
            </Link>
            <span aria-hidden className="text-textMuted">/</span>
            <span aria-current="page" className="text-primary-700">{m.name}</span>
          </nav>

          <div className="mt-8 grid items-center gap-12 lg:grid-cols-2">
            <div>
              <p className={`reveal badge ${m.chip}`}>Module {idx + 1} of 9 · {m.short}</p>
              <h1 className="reveal mt-4 font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl" style={{ "--stagger": 1 } as React.CSSProperties}>
                {m.name}
              </h1>
              <p className="reveal mt-3 font-display text-xl font-semibold text-primary-700" style={{ "--stagger": 2 } as React.CSSProperties}>
                {m.tagline}
              </p>
              <p className="reveal mt-4 max-w-xl text-lg leading-relaxed text-textSecondary" style={{ "--stagger": 3 } as React.CSSProperties}>
                {m.blurb}
              </p>
              <p className="reveal mt-5 flex items-center gap-2 text-sm font-semibold text-textSecondary" style={{ "--stagger": 4 } as React.CSSProperties}>
                <Users size={16} aria-hidden className="text-accent-600" /> Used by: {m.audience}
              </p>
              <div className="reveal mt-8 flex flex-wrap gap-3" style={{ "--stagger": 5 } as React.CSSProperties}>
                <Link href={cta.href} className="btn-primary btn-lg">
                  {cta.label} <ArrowRight size={18} aria-hidden />
                </Link>
                <Link href="/pricing" className="btn-secondary btn-lg">See pricing</Link>
              </div>
            </div>
            <div className="reveal card overflow-hidden p-6 sm:p-8" style={{ "--stagger": 2 } as React.CSSProperties}>
              <Illustration name={m.illustration} className="mx-auto w-full max-w-md animate-floatY" title={`${m.name} illustration`} />
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-y border-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            eyebrow="What's inside"
            title={`${m.name} features`}
            text="Everything in this module works off the same resident, room and bed records as the rest of Trivon."
          />
          <div className="stagger mx-auto mt-12 grid max-w-5xl gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {m.features.map((f, i) => (
              <article key={f.title} className="card-hover p-6" style={{ "--stagger": i % 3 } as React.CSSProperties}>
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${m.chip}`}>
                  <Check size={17} strokeWidth={3} aria-hidden />
                </span>
                <h3 className="mt-4 font-display text-base font-bold">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-textSecondary">{f.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="Workflow" title={`How ${m.name} runs day to day`} />
        <ol className="stagger mx-auto mt-12 grid max-w-5xl gap-5 md:grid-cols-3">
          {m.workflow.map((s, i) => (
            <li key={s.title} className="card-hover relative p-6" style={{ "--stagger": i } as React.CSSProperties}>
              <span className={`flex h-11 w-11 items-center justify-center rounded-2xl font-display text-lg font-bold text-white shadow-pop ${m.dot}`}>
                {i + 1}
              </span>
              <h3 className="mt-4 font-display text-lg font-bold">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-textSecondary">{s.text}</p>
              {i < m.workflow.length - 1 && (
                <ArrowRight aria-hidden size={20} className="absolute -right-3.5 top-1/2 z-10 hidden -translate-y-1/2 text-primary-300 md:block" />
              )}
            </li>
          ))}
        </ol>

        {/* Other modules */}
        <div className="mx-auto mt-16 max-w-5xl">
          <h2 className="text-center font-display text-2xl font-bold tracking-tight">Works with the other eight modules</h2>
          <ul className="mt-7 flex flex-wrap justify-center gap-2.5">
            {others.map((o) => (
              <li key={o.slug}>
                <Link
                  href={`/modules/${o.slug}`}
                  className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-4 py-2 text-sm font-bold text-textSecondary shadow-card transition-all hover:-translate-y-px hover:border-primary-200 hover:text-primary-700"
                >
                  <span aria-hidden className={`h-2 w-2 rounded-full ${o.dot}`} />
                  {o.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Prev / next */}
        <nav aria-label="More modules" className="mx-auto mt-14 grid max-w-5xl gap-4 sm:grid-cols-2">
          <Link href={`/modules/${prev.slug}`} className="card-hover group flex items-center gap-3 p-5">
            <ArrowLeft size={18} aria-hidden className="shrink-0 text-primary-600 transition-transform group-hover:-translate-x-1" />
            <span>
              <span className="block text-xs font-bold uppercase tracking-wider text-textMuted">Previous module</span>
              <span className="font-display text-base font-bold">{prev.name}</span>
            </span>
          </Link>
          <Link href={`/modules/${next.slug}`} className="card-hover group flex items-center justify-end gap-3 p-5 text-right">
            <span>
              <span className="block text-xs font-bold uppercase tracking-wider text-textMuted">Next module</span>
              <span className="font-display text-base font-bold">{next.name}</span>
            </span>
            <ArrowRight size={18} aria-hidden className="shrink-0 text-primary-600 transition-transform group-hover:translate-x-1" />
          </Link>
        </nav>
      </section>

      <CtaBand signedIn={signedIn} />
    </MarketingShell>
  );
}
