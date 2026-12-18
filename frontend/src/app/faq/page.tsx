import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import { FAQ_GROUPS } from "../../components/marketing/data";
import {
  CtaBand, FaqAccordion, MarketingShell, PageHero, isSignedIn,
} from "../../components/marketing/shared";

export const metadata: Metadata = {
  title: "FAQ — Trivon Stay PG Management",
  description:
    "Answers about Trivon Stay: the 30-day free trial, resident and staff logins, QR food tokens, maintenance, billing plans from ₹1,499/month and multi-PG management.",
};

export default function FaqPage() {
  const signedIn = isSignedIn();
  return (
    <MarketingShell>
      <PageHero
        eyebrow="FAQ"
        title={<>Questions, <span className="text-primary">answered</span></>}
        text="Everything PG owners usually ask before starting — trial, residents, daily operations, billing and running more than one property."
      />

      <section className="mx-auto max-w-3xl space-y-12 px-4 pb-16 pt-4 sm:px-6">
        {FAQ_GROUPS.map((group, gi) => (
          <div key={group.title}>
            <h2 className="mb-5 flex items-center gap-3 font-display text-2xl font-bold tracking-tight">
              <span
                aria-hidden
                className={`h-2.5 w-2.5 rounded-full ${
                  ["bg-primary-500", "bg-accent-500", "bg-violet2-500", "bg-green2-500"][gi % 4]
                }`}
              />
              {group.title}
            </h2>
            <FaqAccordion faqs={group.faqs} defaultOpenFirst={gi === 0} />
          </div>
        ))}

        <div className="card flex flex-col items-center gap-4 bg-[linear-gradient(135deg,#FFF3E8,#E6F7F7)] p-8 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-primary-600 shadow-card">
            <Mail size={21} aria-hidden />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold">Still have a question?</h2>
            <p className="mt-1 text-sm text-textSecondary">
              Tell us about your PG and what you want to know — we reply by email.
            </p>
          </div>
          <Link href="/contact" className="btn-primary">
            Contact the team <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      </section>

      <CtaBand signedIn={signedIn} />
    </MarketingShell>
  );
}
