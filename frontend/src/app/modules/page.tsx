import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { MODULES } from "../../components/marketing/data";
import {
  CtaBand, MarketingShell, ModuleCard, PageHero, SectionHeading, isSignedIn,
} from "../../components/marketing/shared";

export const metadata: Metadata = {
  title: "Modules — Trivon Stay PG Management",
  description:
    "Nine modules for PG operations: Smart Food QR tokens, billing and dues, maintenance, resident experience, inventory, security, staff payroll, analytics and multi-PG portfolio.",
};

const ROLE_COVERAGE = [
  { role: "Owner", chip: "bg-primary-50 text-primary-700", points: ["Occupancy, collections and dues at a glance", "Billing runs, payroll and analytics", "Every property from one account"] },
  { role: "Staff", chip: "bg-accent-50 text-accent-600", points: ["Assigned tickets and cleaning schedules", "Food token scanning and menu updates", "Gate entries and visitor logs"] },
  { role: "Resident", chip: "bg-violet2-50 text-violet2-600", points: ["Menu, meal tokens and food feedback", "Rent invoices and payment status", "Maintenance requests and SOS"] },
];

export default function ModulesPage() {
  const signedIn = isSignedIn();
  return (
    <MarketingShell>
      <PageHero
        eyebrow="Modules"
        title={<>Nine modules. <span className="text-primary">One platform</span> for the whole PG.</>}
        text="No stitching together a billing app, a food register and a WhatsApp group. Every module shares the same residents, rooms and beds — open any module to see its features and workflow."
      />

      <section className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6">
        <div className="stagger grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {MODULES.map((m, i) => <ModuleCard key={m.slug} module={m} index={i} />)}
        </div>
      </section>

      <section className="border-y border-border bg-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <SectionHeading
            eyebrow="One record, every role"
            title="The same data, the right view for each person"
            text="Because modules share one resident and room record, a payment, a meal scan and a repair ticket all attach to the same stay."
          />
          <div className="stagger mx-auto mt-12 grid max-w-5xl gap-5 md:grid-cols-3">
            {ROLE_COVERAGE.map((r, i) => (
              <article key={r.role} className="card-hover p-6" style={{ "--stagger": i } as React.CSSProperties}>
                <span className={`badge ${r.chip}`}>{r.role}</span>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {r.points.map((p) => (
                    <li key={p} className="flex items-start gap-2.5">
                      <Check size={15} strokeWidth={3} aria-hidden className="mt-0.5 shrink-0 text-green2-600" />
                      <span className="text-textSecondary">{p}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <div className="mt-10 text-center">
            <Link href="/how-it-works" className="btn-secondary btn-lg">
              See how each role uses Trivon <ArrowRight size={17} aria-hidden />
            </Link>
          </div>
        </div>
      </section>

      <CtaBand signedIn={signedIn} title="Try every module free for 30 days" />
    </MarketingShell>
  );
}
