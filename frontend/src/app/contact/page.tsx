import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, CalendarClock, Mail } from "lucide-react";
import { Illustration } from "../../components/illustrations/Illustrations";
import ContactForm from "../../components/marketing/ContactForm";
import {
  CtaBand, MarketingShell, PageHero, isSignedIn, primaryCta,
} from "../../components/marketing/shared";

export const metadata: Metadata = {
  title: "Contact & Demo — Trivon Stay PG Management",
  description:
    "Book a Trivon Stay demo or ask about pricing and multi-PG plans. Tell us about your property and the team will reply by email.",
};

const REASONS = [
  {
    icon: CalendarClock, chip: "bg-primary-50 text-primary-700",
    title: "See it on your property",
    text: "A demo walkthrough using a PG setup like yours — rooms, beds, food tokens and billing included.",
  },
  {
    icon: Building2, chip: "bg-violet2-50 text-violet2-600",
    title: "Multi-PG & Enterprise",
    text: "Running several properties? Talk to us about portfolio setup and custom Enterprise pricing.",
  },
  {
    icon: Mail, chip: "bg-accent-50 text-accent-600",
    title: "Straight to the team",
    text: "Your message goes to contact@orynez.com, the Orynez team behind Trivon Stay — no call-centre queue.",
  },
];

export default function ContactPage() {
  const signedIn = isSignedIn();
  const cta = primaryCta(signedIn);
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Contact"
        title={<>Talk to the <span className="text-primary">Trivon team</span></>}
        text="Book a demo, ask about plans, or tell us how your PG runs today — we will reply by email with next steps."
      />

      <section className="mx-auto grid max-w-7xl items-start gap-8 px-4 pb-16 pt-4 sm:px-6 lg:grid-cols-[1fr_1.35fr]">
        <div className="space-y-5">
          <div className="card overflow-hidden p-6">
            <Illustration name="auth" className="mx-auto w-full max-w-xs" title="Talking with the Trivon Stay team" />
          </div>
          {REASONS.map((r) => (
            <article key={r.title} className="card-hover flex gap-4 p-5">
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${r.chip}`}>
                <r.icon size={20} aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-base font-bold">{r.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-textSecondary">{r.text}</p>
              </div>
            </article>
          ))}
          <p className="px-1 text-sm text-textSecondary">
            Prefer to explore on your own first?{" "}
            <Link href={cta.href} className="inline-flex items-center gap-1 font-bold text-primary-700 hover:underline">
              {cta.label} <ArrowRight size={14} aria-hidden />
            </Link>
          </p>
        </div>

        <ContactForm />
      </section>

      <CtaBand signedIn={signedIn} title="Or start free and explore it yourself" />
    </MarketingShell>
  );
}
