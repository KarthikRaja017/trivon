"use client";

/** Add expense — full page form (no modal). */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import api from "../../../../../../lib/axios";
import { titleCase } from "../../../../../../lib/format";
import { Button, PageHeader } from "../../../../../../components/ui/primitives";
import { Breadcrumbs, Field, FormSection } from "../../../../../../components/ui/industrial";
import { EXPENSE_CATEGORIES, Notice, categoryLabel, errMsg } from "../../../../../../components/financials/finUi";

export default function NewExpensePage() {
  const router = useRouter();
  const [form, setForm] = useState({
    category: "grocery", description: "", amount: "",
    expense_date: new Date().toISOString().slice(0, 10),
    payment_method: "upi", vendor_name: "", notes: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!form.description.trim() || !(Number(form.amount) > 0)) {
      setError("Description and an amount greater than zero are required.");
      return;
    }
    setBusy(true); setError(null);
    try {
      await api.post("/financials/expenses", {
        ...form, amount: Number(form.amount),
        vendor_name: form.vendor_name || undefined,
        notes: form.notes || undefined,
      });
      router.push("/dashboard/financials");
    } catch (e) {
      setError(errMsg(e, "Could not save the expense."));
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Breadcrumbs items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Financials", href: "/dashboard/financials" },
        { label: "Add expense" },
      ]} />
      <PageHeader eyebrow="Expenses" title="Add expense"
        subtitle="Record an outflow — it feeds the P&L and analytics immediately."
        illustration="billing" />
      <Notice text={error} tone="error" />
      <FormSection title="Expense details">
        <Field label="Category" required>
          <select className="input" value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{categoryLabel(c)}</option>
            ))}
          </select>
        </Field>
        <Field label="Amount (₹)" required>
          <input className="input" type="number" min={0} step="0.01"
            placeholder="e.g. 4500" value={form.amount}
            onChange={(e) => setForm({ ...form, amount: e.target.value })} />
        </Field>
        <Field label="Description" required full>
          <input className="input" placeholder="e.g. Weekly grocery — rice, dal, vegetables"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Field label="Expense date" required>
          <input className="input" type="date" value={form.expense_date}
            onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
        </Field>
        <Field label="Paid via" required>
          <select className="input" value={form.payment_method}
            onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
            {["upi", "cash", "bank_transfer", "cheque"].map((m) => (
              <option key={m} value={m}>{titleCase(m)}</option>
            ))}
          </select>
        </Field>
        <Field label="Vendor">
          <input className="input" placeholder="e.g. FreshMart Wholesale"
            value={form.vendor_name}
            onChange={(e) => setForm({ ...form, vendor_name: e.target.value })} />
        </Field>
        <Field label="Notes">
          <input className="input" placeholder="Optional"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })} />
        </Field>
      </FormSection>
      <div className="flex gap-2">
        <Button loading={busy} onClick={submit}>Save expense</Button>
        <Button variant="secondary" onClick={() => router.push("/dashboard/financials")}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
