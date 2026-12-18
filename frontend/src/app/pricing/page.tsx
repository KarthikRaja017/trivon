import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, IndianRupee, Minus } from "lucide-react";
import PricingCards from "../../components/marketing/PricingCards";
import { ALL_FAQS, COMPARISON } from "../../components/marketing/data";
import {
  CtaBand, FaqAccordion, MarketingShell, PageHero, SectionHeading, isSignedIn,
} from "../../components/marketing/shared";

export const metadata: Metadata = {
  title: "Pricing — Trivon Stay PG Management",
  description:
    "Trivon Stay pricing: Starter ₹1,499/month, Professional ₹3,499/month, Enterprise custom for multi-PG operators. Annual billing ₹14,990/₹34,990. 30-day free trial on every plan.",
};

const INCLUDED_EVERYWHERE = [
  "30-day free trial, no card to register",
  "Owner, staff and resident logins",
  "Light, colourful dashboard on any device",
  "Your data carries over when you pick a plan",
];

function Cell({ value }: { value: boolean | string }) {
  if (value === true)
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-green2-50 text-green2-600">
        <Check size={13} strokeWidth={3} aria-label="Included" />
      </span>
    );
  if (value === false)
    return (
      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-muted text-textMuted">
        <Minus size={13} aria-label="Not included" />
      </span>
    );
  return <span className="text-sm font-semibold text-textSecondary">{value}</span>;
}

export default function PricingPage() {
  const signedIn = isSignedIn();
  const billingFaqs = ALL_FAQS.filter((f) =>
    ["How does the free trial work?", "What happens when my trial ends?", "Can I change plans later?"].includes(f.q),
  );

  return (
    <MarketingShell>
      <PageHero
        eyebrow="Pricing"
        title={<>Simple plans for <span className="text-primary">every PG</span></>}
        text="Start with 30 days free, then pick the plan that fits your property. Prices are per property, in INR — no per-resident charges."
      />

      <section className="mx-auto max-w-7xl px-4 pb-16 pt-2 sm:px-6">
        <PricingCards signedIn={signedIn} />
        <p className="mt-10 flex items-center justify-center gap-1.5 text-center text-sm text-textMuted">
          <IndianRupee size={15} aria-hidden />
          Starter ₹1,499/month or ₹14,990/year · Professional ₹3,499/month or ₹34,990/year ·
          Enterprise is customised to your portfolio.
        </p>
        <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold text-textSecondary">
          {INCLUDED_EVERYWHERE.map((t) => (
            <li key={t} className="flex items-center gap-1.5">
              <Check size={15} strokeWidth={3} aria-hidden className="text-green2-600" /> {t}
            </li>
          ))}
        </ul>
      </section>

      {/* Comparison table */}
      <section className="border-y border-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            eyebrow="Compare plans"
            title="What's in each plan"
            text="Starter covers the daily core of a single PG. Professional adds inventory, payroll and analytics. Enterprise unlocks multi-PG and security."
          />
          <div className="table-wrap mx-auto mt-12 max-w-4xl">
            <table className="table min-w-[560px]">
              <caption className="sr-only">Feature comparison across Starter, Professional and Enterprise plans</caption>
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col" className="text-center">Starter<br /><span className="font-semibold normal-case tracking-normal text-textSecondary">₹1,499/mo</span></th>
                  <th scope="col" className="text-center !bg-primary-50 text-primary-700">Professional<br /><span className="font-semibold normal-case tracking-normal">₹3,499/mo</span></th>
                  <th scope="col" className="text-center">Enterprise<br /><span className="font-semibold normal-case tracking-normal text-textSecondary">Custom</span></th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map(([label, starter, pro, ent]) => (
                  <tr key={label}>
                    <th scope="row" className="px-4 py-3.5 text-left font-medium text-textPrimary">{label}</th>
                    <td className="text-center"><Cell value={starter} /></td>
                    <td className="bg-primary-50/50 text-center"><Cell value={pro} /></td>
                    <td className="text-center"><Cell value={ent} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mx-auto mt-6 max-w-2xl text-center text-sm text-textSecondary">
            Not sure which plan fits?{" "}
            <Link href="/contact" className="font-bold text-primary-700 hover:underline">
              Talk to us about your property
            </Link>{" "}
            or start the free trial and decide with real data.
          </p>
        </div>
      </section>

      {/* Pricing FAQ mini */}
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <SectionHeading eyebrow="Billing questions" title="Before you start" />
        <div className="mt-10">
          <FaqAccordion faqs={billingFaqs} defaultOpenFirst />
        </div>
        <div className="mt-8 text-center">
          <Link href="/faq" className="btn-secondary">
            Read all FAQs <ArrowRight size={15} aria-hidden />
          </Link>
        </div>
      </section>

      <CtaBand signedIn={signedIn} />
    </MarketingShell>
  );
}
