"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { PLANS } from "./data";

const inr = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export default function PricingCards({ signedIn, compact = false }: { signedIn: boolean; compact?: boolean }) {
  const [annual, setAnnual] = useState(false);

  return (
    <div>
      {!compact && (
        <div className="mb-10 flex flex-col items-center gap-2">
          <div
            role="group"
            aria-label="Billing period"
            className="inline-flex rounded-full border border-border bg-white p-1 shadow-card"
          >
            {(["Monthly", "Annual"] as const).map((label) => {
              const active = annual === (label === "Annual");
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAnnual(label === "Annual")}
                  className={`rounded-full px-5 py-2 text-sm font-bold transition-colors ${
                    active ? "bg-primary text-white shadow-primary" : "text-textSecondary hover:text-primary-700"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <p className="text-xs font-semibold text-green2-600">
            Annual billing = two months free compared with monthly
          </p>
        </div>
      )}

      <div className="stagger mx-auto grid max-w-5xl items-stretch gap-5 lg:grid-cols-3">
        {PLANS.map((plan, i) => {
          const price = annual ? plan.annual : plan.monthly;
          const href =
            plan.name === "Enterprise" ? "/contact" : signedIn ? "/dashboard" : "/register";
          return (
            <article
              key={plan.name}
              style={{ "--stagger": i } as React.CSSProperties}
              className={
                plan.featured
                  ? "relative flex flex-col rounded-card border-2 border-primary bg-white p-7 shadow-card-hover lg:-my-3 lg:py-10"
                  : "card-hover flex flex-col p-7"
              }
            >
              {plan.featured && (
                <span className="badge-saffron absolute -top-3 left-1/2 -translate-x-1/2 shadow-sm">
                  Most popular
                </span>
              )}
              <h3 className="font-display text-lg font-bold">{plan.name}</h3>
              <p className="mt-1 text-sm text-textSecondary">{plan.tagline}</p>
              <p className="mt-5 flex flex-wrap items-baseline gap-x-1.5">
                <span
                  key={String(price)}
                  className={`animate-fadeIn font-display text-4xl font-bold tracking-tight ${plan.featured ? "text-primary-600" : ""}`}
                >
                  {price === null ? "Custom" : inr(price)}
                </span>
                {price !== null && (
                  <span className="text-sm font-semibold text-textMuted">
                    /{annual ? "year" : "month"} per property
                  </span>
                )}
              </p>
              {price !== null && !compact && (
                <p className="mt-1 text-xs font-medium text-textMuted">
                  {annual
                    ? `Works out to ${inr(Math.round(price / 12))}/month, billed annually`
                    : `Or ${inr(plan.annual ?? 0)}/year on annual billing`}
                </p>
              )}
              <ul className="mt-6 flex-1 space-y-2.5 text-sm">
                {(compact ? plan.features.slice(0, 4) : plan.features).map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                        plan.featured ? "bg-primary-50 text-primary-700" : "bg-accent-50 text-accent-600"
                      }`}
                    >
                      <Check size={12} strokeWidth={3} aria-hidden />
                    </span>
                    <span className="text-textSecondary">{f}</span>
                  </li>
                ))}
              </ul>
              <Link href={href} className={`${plan.featured ? "btn-primary" : "btn-secondary"} mt-7 w-full`}>
                {signedIn && plan.name !== "Enterprise" ? "Open dashboard" : plan.cta}
              </Link>
            </article>
          );
        })}
      </div>
    </div>
  );
}
