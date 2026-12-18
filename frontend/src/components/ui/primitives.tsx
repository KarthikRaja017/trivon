"use client";

import React from "react";
import { AlertTriangle, Loader2, RefreshCw } from "lucide-react";
import { Illustration, type IllustrationName } from "../illustrations/Illustrations";

/** Shared UI primitives. Page agents: prefer these + globals.css classes
 *  (.btn-primary, .input, .card, .badge-*, .table, .empty-state...). */

export type Accent = "saffron" | "teal" | "violet" | "blue" | "green" | "amber" | "rose";

export const ACCENT: Record<Accent, { text: string; bg: string; ring: string; hex: string; tint: string }> = {
  saffron: { text: "text-primary-700", bg: "bg-primary-50", ring: "ring-primary-100", hex: "#FF6B00", tint: "#FFF3E8" },
  teal: { text: "text-accent-600", bg: "bg-accent-50", ring: "ring-accent-100", hex: "#0E9594", tint: "#E6F7F7" },
  violet: { text: "text-violet2-600", bg: "bg-violet2-50", ring: "ring-violet2-100", hex: "#7C4DFF", tint: "#F1EBFF" },
  blue: { text: "text-blue2-600", bg: "bg-blue2-50", ring: "ring-blue2-100", hex: "#2563EB", tint: "#E8F0FE" },
  green: { text: "text-green2-600", bg: "bg-green2-50", ring: "ring-green2-100", hex: "#16A34A", tint: "#E6F7EC" },
  amber: { text: "text-amber2-600", bg: "bg-amber2-50", ring: "ring-amber2-100", hex: "#D97706", tint: "#FFF6E0" },
  rose: { text: "text-rose2-600", bg: "bg-rose2-50", ring: "ring-rose2-100", hex: "#E11D48", tint: "#FFEDEF" },
};

/** Module -> accent + illustration, so every module keeps its own colour. */
export const MODULE_THEME: Record<string, { accent: Accent; illustration: IllustrationName }> = {
  dashboard: { accent: "saffron", illustration: "landing" },
  residents: { accent: "violet", illustration: "community" },
  rooms: { accent: "blue", illustration: "rooms" },
  food: { accent: "amber", illustration: "food" },
  billing: { accent: "green", illustration: "billing" },
  financials: { accent: "green", illustration: "billing" },
  maintenance: { accent: "blue", illustration: "maintenance" },
  inventory: { accent: "teal", illustration: "inventory" },
  security: { accent: "blue", illustration: "security" },
  staff: { accent: "saffron", illustration: "staff" },
  analytics: { accent: "violet", illustration: "analytics" },
  portfolio: { accent: "green", illustration: "portfolio" },
  "multi-pg": { accent: "green", illustration: "portfolio" },
  notifications: { accent: "amber", illustration: "notifications" },
};

export function Button({
  variant = "primary", size, loading, className = "", children, disabled, ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "teal" | "secondary" | "ghost" | "danger";
  size?: "sm" | "lg"; loading?: boolean;
}) {
  const v = { primary: "btn-primary", teal: "btn-teal", secondary: "btn-secondary", ghost: "btn-ghost", danger: "btn-danger" }[variant];
  return (
    <button className={`${v} ${size === "sm" ? "btn-sm" : size === "lg" ? "btn-lg" : ""} ${className}`}
      disabled={disabled || loading} {...props}>
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

export function Badge({ accent = "saffron", dot, className = "", children }: {
  accent?: Accent | "neutral"; dot?: boolean; className?: string; children: React.ReactNode;
}) {
  return (
    <span className={`badge-${accent} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

export function Card({ className = "", children, hover }: {
  className?: string; children: React.ReactNode; hover?: boolean;
}) {
  return <div className={`${hover ? "card-hover" : "card"} ${className}`}>{children}</div>;
}

export function PageHeader({ eyebrow, title, subtitle, actions, illustration }: {
  eyebrow?: string; title: string; subtitle?: string;
  actions?: React.ReactNode; illustration?: IllustrationName;
}) {
  return (
    <div className="reveal mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        {illustration && <Illustration name={illustration} className="hidden sm:block h-16 w-20 shrink-0" />}
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="page-title">{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function EmptyState({ illustration = "empty", title, message, action, className = "" }: {
  illustration?: IllustrationName; title: string; message?: string;
  action?: React.ReactNode; className?: string;
}) {
  return (
    <div className={`empty-state ${className}`}>
      <Illustration name={illustration} className="w-44 max-w-full" />
      <h3 className="mt-4 font-display text-lg font-bold text-textPrimary">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-textSecondary">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = "Something went wrong", message, onRetry, className = "" }: {
  title?: string; message?: string; onRetry?: () => void; className?: string;
}) {
  return (
    <div className={`error-state ${className}`} role="alert">
      <Illustration name="error" className="w-40 max-w-full" />
      <h3 className="mt-4 flex items-center gap-2 font-display text-lg font-bold text-textPrimary">
        <AlertTriangle size={18} className="text-error" aria-hidden /> {title}
      </h3>
      {message && <p className="mt-1 max-w-sm text-sm text-textSecondary">{message}</p>}
      {onRetry && (
        <Button variant="secondary" className="mt-5" onClick={onRetry}>
          <RefreshCw size={15} aria-hidden /> Try again
        </Button>
      )}
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />;
}

export function CardSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="card p-5" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-3 h-8 w-24" />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="mt-3 h-3.5 w-full" />
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="table-wrap p-4" aria-busy="true" aria-label="Loading table">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4 py-2.5">
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} className={`h-4 ${c === 0 ? "w-1/3" : "flex-1"}`} />
          ))}
        </div>
      ))}
    </div>
  );
}
