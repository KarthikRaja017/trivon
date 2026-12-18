import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarCheck2, Check } from "lucide-react";
import { Illustration, type IllustrationName } from "../../components/illustrations/Illustrations";
import {
  CtaBand, MarketingShell, PageHero, SectionHeading, isSignedIn, primaryCta,
} from "../../components/marketing/shared";

export const metadata: Metadata = {
  title: "How It Works — Trivon Stay PG Management",
  description:
    "How owners, staff and residents use Trivon Stay day to day, plus a 30-day onboarding path from signup to running your PG's full month on the platform.",
};

const ROLES: {
  role: string; chip: string; illustration: IllustrationName; title: string;
  steps: { title: string; text: string }[];
}[] = [
  {
    role: "Owner",
    chip: "bg-primary-50 text-primary-700",
    illustration: "rooms",
    title: "Set up once, oversee everything",
    steps: [
      { title: "Create the property", text: "Register, add your PG with its floors, rooms and beds, and set rent and deposit terms per bed." },
      { title: "Onboard residents and staff", text: "Add current residents against beds, invite wardens, cooks and housekeeping with role-based logins." },
      { title: "Run the month", text: "Generate the billing run, watch dues ageing, approve payroll and check occupancy and collections in analytics." },
      { title: "Grow to more properties", text: "Add further PGs under the same account and switch between them without mixing their data." },
    ],
  },
  {
    role: "Staff",
    chip: "bg-accent-50 text-accent-600",
    illustration: "notifications",
    title: "The day's work, clearly assigned",
    steps: [
      { title: "Sign in to your role", text: "Each team member sees only their area — kitchen, maintenance, housekeeping or the gate." },
      { title: "Work the assigned list", text: "Tickets, cleaning schedules and menu updates arrive as clear tasks instead of phone calls." },
      { title: "Scan and record", text: "Food tokens are scanned at the counter; gate entries and visitors are logged as they happen." },
      { title: "Close the loop", text: "Completed work is marked done, and the resident who raised it sees the status change." },
    ],
  },
  {
    role: "Resident",
    chip: "bg-violet2-50 text-violet2-600",
    illustration: "success",
    title: "Everything about the stay, in one login",
    steps: [
      { title: "Move in with a record", text: "Details, documents, room and bed allocation and meal plan are captured at onboarding." },
      { title: "Eat with a token", text: "The day's menu and QR food token are ready in the resident login for each meal." },
      { title: "See bills clearly", text: "Rent invoices, dues and deposit records are visible, so there is never a dispute about balances." },
      { title: "Ask for help fast", text: "Maintenance requests and the emergency SOS go straight to the property team." },
    ],
  },
];

const TIMELINE = [
  {
    when: "Day 1", chip: "bg-primary text-white",
    title: "Account and property setup",
    text: "Register as owner, create the PG, and enter floors, rooms and beds with rent terms. Your 30-day free trial starts here.",
  },
  {
    when: "Days 2–3", chip: "bg-accent text-white",
    title: "Residents and staff onboard",
    text: "Add current residents against their beds with documents and meal plans; invite staff with role-based logins.",
  },
  {
    when: "Week 1", chip: "bg-violet2-500 text-white",
    title: "Daily operations go live",
    text: "Menus and QR food tokens run at the counter, maintenance tickets replace the complaint register, and gate entries are logged.",
  },
  {
    when: "Weeks 2–3", chip: "bg-blue2-500 text-white",
    title: "Billing and stock settle in",
    text: "The first billing run goes out, dues and deposits are tracked in the open, and inventory and grocery stock are recorded.",
  },
  {
    when: "Day 30", chip: "bg-green2-500 text-white",
    title: "Review and choose a plan",
    text: "Check occupancy, collections and expenses in analytics, then pick Starter, Professional or Enterprise — your data carries over.",
  },
];

export default function HowItWorksPage() {
  const signedIn = isSignedIn();
  const cta = primaryCta(signedIn);
  return (
    <MarketingShell>
      <PageHero
        eyebrow="How it works"
        title={<>From registers to <span className="text-primary">one running system</span></>}
        text="Trivon fits the way a PG already works — owners oversee, staff execute, residents self-serve — with every action recorded against the same room and bed."
      >
        <div className="reveal mt-8 flex flex-wrap justify-center gap-3" style={{ "--stagger": 3 } as React.CSSProperties}>
          <Link href={cta.href} className="btn-primary btn-lg">
            {cta.label} <ArrowRight size={18} aria-hidden />
          </Link>
          <Link href="/modules" className="btn-secondary btn-lg">Explore the modules</Link>
        </div>
      </PageHero>

      {/* Role flows */}
      <section className="mx-auto max-w-7xl space-y-14 px-4 pb-16 pt-6 sm:px-6">
        {ROLES.map((r, ri) => (
          <article
            key={r.role}
            className={`grid items-center gap-10 lg:grid-cols-[1fr_1.25fr] ${ri % 2 === 1 ? "lg:[&>*:first-child]:order-2" : ""}`}
          >
            <div className="card overflow-hidden p-6 sm:p-8">
              <Illustration name={r.illustration} className="mx-auto w-full max-w-sm" title={`${r.role} using Trivon Stay`} />
              <p className="mt-4 text-center">
                <span className={`badge ${r.chip}`}>{r.role} flow</span>
              </p>
            </div>
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight">{r.title}</h2>
              <ol className="mt-7 space-y-5">
                {r.steps.map((s, i) => (
                  <li key={s.title} className="flex gap-4">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 font-display text-sm font-bold text-primary-700">
                      {i + 1}
                    </span>
                    <div>
                      <h3 className="font-display text-base font-bold">{s.title}</h3>
                      <p className="mt-0.5 text-sm leading-relaxed text-textSecondary">{s.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </article>
        ))}
      </section>

      {/* 30-day onboarding timeline */}
      <section className="border-y border-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            eyebrow="Onboarding"
            title="Your first 30 days on Trivon"
            text="The free trial is designed as a real onboarding month — by day 30 the property has run a full cycle on the platform."
          />
          <ol className="relative mx-auto mt-14 max-w-3xl space-y-6 before:absolute before:bottom-4 before:left-[21px] before:top-4 before:w-0.5 before:bg-[linear-gradient(#FFC794,#7FD1D0,#B79CFF,#86D8A6)] sm:before:left-1/2">
            {TIMELINE.map((t, i) => (
              <li
                key={t.when}
                className={`relative flex gap-5 pl-0 sm:w-1/2 ${i % 2 === 0 ? "sm:pr-12" : "sm:ml-auto sm:pl-12"}`}
              >
                <span
                  aria-hidden
                  className={`absolute left-[9px] top-5 z-10 flex h-6 w-6 items-center justify-center rounded-full ring-4 ring-white ${t.chip} ${
                    i % 2 === 0 ? "sm:left-auto sm:-right-3" : "sm:-left-3"
                  }`}
                >
                  <Check size={13} strokeWidth={3.5} />
                </span>
                <div className="card-hover ml-14 flex-1 p-6 sm:ml-0">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary-600">
                    <CalendarCheck2 size={14} aria-hidden /> {t.when}
                  </p>
                  <h3 className="mt-2 font-display text-lg font-bold">{t.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-textSecondary">{t.text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-12 text-center">
            <Link href="/pricing" className="btn-secondary btn-lg">
              See what plans cost after the trial <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <CtaBand signedIn={signedIn} />
    </MarketingShell>
  );
}
