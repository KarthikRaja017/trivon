"use client";

/** Shared types + small building blocks for the Financials console. */
import React, { useEffect, useState } from "react";
import { CreditCard, Info } from "lucide-react";
import api from "../../lib/axios";
import { inr, titleCase } from "../../lib/format";
import { Button, Card } from "../ui/primitives";
import { Field, FormSection } from "../ui/industrial";

export interface Invoice {
  id: string; invoice_number: string; resident_id: string;
  resident_name: string; room: string; bed_number?: string | null;
  billing_month: number; billing_year: number; billing_label: string;
  rent_amount: number; meal_amount: number; other_charges: number;
  discount: number; late_fee: number; total_amount: number;
  amount_paid: number; balance: number; due_date: string;
  status: string; stored_status: string; ageing_bucket: string;
  days_overdue: number; notes?: string | null;
}

export interface Payment {
  id: string; receipt_number: string; invoice_id: string;
  invoice_number: string; resident_name: string; room: string;
  amount_paid: number; payment_date: string; payment_method: string;
  transaction_reference?: string | null; is_verified: boolean;
  collected_by_name?: string | null; notes?: string | null;
}

export interface Deposit {
  id: string; resident_id: string; resident_name: string; room: string;
  resident_status: string; held: number; refunded: number;
  deduction_amount: number; balance: number; status: string;
  paid_date?: string | null; refund_date?: string | null;
  deduction_reason?: string | null;
}

export interface Expense {
  id: string; category: string; description: string; amount: number;
  expense_date: string; payment_method: string; vendor_name?: string | null;
  paid_by?: string; notes?: string | null;
}

export interface Overview {
  billed_this_month: number; collected_this_month: number;
  collection_rate: number | null; outstanding: number;
  overdue_amount: number; overdue_count: number;
  unverified_payments_amount: number; razorpay_connected: boolean;
}

export const EXPENSE_CATEGORIES = [
  "grocery", "electricity", "water", "staff_salary", "maintenance",
  "repairs", "cleaning", "rent", "internet", "security", "miscellaneous",
];

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function errMsg(e: unknown, fallback: string): string {
  const err = e as { response?: { data?: { message?: string } } };
  return err?.response?.data?.message ?? fallback;
}

export function Notice({ text, tone = "info" }: {
  text: string | null; tone?: "info" | "error" | "success";
}) {
  if (!text) return null;
  const cls = tone === "error"
    ? "border-rose2-100 bg-rose2-50 text-rose2-600"
    : tone === "success"
      ? "border-green2-100 bg-green2-50 text-green2-600"
      : "border-blue2-100 bg-blue2-50 text-blue2-600";
  return (
    <div className={`mb-4 flex gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${cls}`}
      role={tone === "error" ? "alert" : "status"}>
      <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
      <span>{text}</span>
    </div>
  );
}

export function RazorpayNotice() {
  return (
    <Card className="mb-5 flex flex-wrap items-center gap-3 px-4 py-3">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
        <CreditCard size={17} aria-hidden />
      </span>
      <p className="min-w-[220px] flex-1 text-sm text-textSecondary">
        <span className="font-semibold text-textPrimary">Online collection is off.</span>{" "}
        Connect Razorpay to enable online collection and payment links. Until
        then, record UPI / cash / bank payments manually — those records are real.
      </p>
      <Button variant="secondary" size="sm" disabled
        title="Razorpay is not connected yet">
        Connect Razorpay
      </Button>
    </Card>
  );
}

/** Billing settings: due day, late-fee type/amount, grace days. */
export function BillingSettingsPanel({ onSaved }: { onSaved?: () => void }) {
  const [form, setForm] = useState({
    default_rent_due_day: 5, late_fee_type: "percent",
    late_fee_percent: 2, late_fee_flat: 0, grace_days: 0,
    owner_upi_id: "", owner_upi_name: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get("/financials/settings")
      .then((res) => {
        const d = res.data?.data ?? {};
        setForm({
          default_rent_due_day: d.default_rent_due_day ?? 5,
          late_fee_type: d.late_fee_type ?? "percent",
          late_fee_percent: d.late_fee_percent ?? 0,
          late_fee_flat: d.late_fee_flat ?? 0,
          grace_days: d.grace_days ?? 0,
          owner_upi_id: d.owner_upi_id ?? "",
          owner_upi_name: d.owner_upi_name ?? "",
        });
      })
      .catch((e) => setError(errMsg(e, "Could not load billing settings.")))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    setSaving(true); setMsg(null); setError(null);
    try {
      await api.put("/financials/settings", form);
      setMsg("Billing settings saved. They apply to the next billing run.");
      onSaved?.();
    } catch (e) {
      setError(errMsg(e, "Could not save billing settings."));
    } finally { setSaving(false); }
  };

  if (loading) return <div className="card px-5 py-8"><div className="skeleton h-24 w-full" /></div>;

  return (
    <div>
      <Notice text={msg} tone="success" />
      <Notice text={error} tone="error" />
      <FormSection title="Billing settings"
        description="Due day, late fee and grace period used by every billing run.">
        <Field label="Rent due day of month" required
          hint="Invoices are due on this day of the billing month (1–28).">
          <input className="input" type="number" min={1} max={28}
            value={form.default_rent_due_day}
            onChange={(e) => setForm({ ...form, default_rent_due_day: Number(e.target.value) })} />
        </Field>
        <Field label="Grace days after due date" required
          hint="No late fee is charged until the grace period passes.">
          <input className="input" type="number" min={0} max={60}
            value={form.grace_days}
            onChange={(e) => setForm({ ...form, grace_days: Number(e.target.value) })} />
        </Field>
        <Field label="Late fee type" required>
          <select className="input" value={form.late_fee_type}
            onChange={(e) => setForm({ ...form, late_fee_type: e.target.value })}>
            <option value="percent">Percent of overdue balance</option>
            <option value="flat">Flat amount</option>
          </select>
        </Field>
        {form.late_fee_type === "percent" ? (
          <Field label="Late fee percent (%)" required
            hint="Applied once per billing run on the previous overdue balance.">
            <input className="input" type="number" min={0} step="0.5"
              value={form.late_fee_percent}
              onChange={(e) => setForm({ ...form, late_fee_percent: Number(e.target.value) })} />
          </Field>
        ) : (
          <Field label="Late fee flat amount (₹)" required
            hint="Charged once per billing run when a previous invoice is overdue.">
            <input className="input" type="number" min={0}
              value={form.late_fee_flat}
              onChange={(e) => setForm({ ...form, late_fee_flat: Number(e.target.value) })} />
          </Field>
        )}
        <Field label="Owner UPI ID (shown to residents)"
          hint="Residents pay this UPI ID directly; you record the payment here.">
          <input className="input" placeholder="yourname@okhdfcbank"
            value={form.owner_upi_id}
            onChange={(e) => setForm({ ...form, owner_upi_id: e.target.value })} />
        </Field>
        <Field label="UPI display name">
          <input className="input" placeholder="PG name"
            value={form.owner_upi_name}
            onChange={(e) => setForm({ ...form, owner_upi_name: e.target.value })} />
        </Field>
      </FormSection>
      <Button loading={saving} onClick={save}>Save billing settings</Button>
    </div>
  );
}

export function categoryLabel(c: string) {
  return titleCase(c);
}

export function moneyCell(v: number) {
  return <span className="font-semibold text-textPrimary">{inr(v)}</span>;
}
