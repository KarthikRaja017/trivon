"use client";

/** Generate monthly bills — preview (pro-rata, meal, charges, late fee)
 *  then confirm. Idempotent: already-generated residents are skipped. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Receipt, SkipForward } from "lucide-react";
import api from "../../../../../lib/axios";
import { fmtDate, inr } from "../../../../../lib/format";
import { Button, Card, EmptyState, PageHeader } from "../../../../../components/ui/primitives";
import { Breadcrumbs, Field, FormSection } from "../../../../../components/ui/industrial";
import { MONTHS, Notice, errMsg } from "../../../../../components/financials/finUi";

interface Line {
  resident_id: string; resident_name: string; room: string;
  monthly_rent: number; occupied_days: number; days_in_month: number;
  pro_rata: boolean; check_in_date: string;
  rent_amount: number; meal_amount: number; other_charges: number;
  charges: { id: string; charge_type: string; description: string; amount: number }[];
  previous_overdue_balance: number; late_fee: number; total_amount: number;
}

interface Preview {
  due_date: string; lines: Line[];
  skipped: { resident_id: string; resident_name: string; room: string; reason: string }[];
  totals: { residents: number; skipped: number; rent: number; meal: number;
    other_charges: number; late_fee: number; total: number };
}

interface Report {
  generated: number; skipped: number; total_billed: number;
  created: { id: string; invoice_number: string; resident_name: string; total_amount: number }[];
  skipped_residents: { resident_name: string; reason: string }[];
}

export default function GenerateBillsPage() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [includeMeal, setIncludeMeal] = useState(true);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPreview = useCallback(async () => {
    setLoading(true); setError(null); setReport(null);
    try {
      const res = await api.post("/financials/billing-run/preview", {
        month, year, include_meal_charges: includeMeal,
      });
      setPreview(res.data?.data ?? null);
    } catch (e) {
      setError(errMsg(e, "Could not build the billing preview."));
      setPreview(null);
    } finally { setLoading(false); }
  }, [month, year, includeMeal]);

  useEffect(() => { void loadPreview(); }, [loadPreview]);

  const confirm = async () => {
    setConfirming(true); setError(null);
    try {
      const res = await api.post("/financials/billing-run/confirm", {
        month, year, include_meal_charges: includeMeal,
      });
      setReport(res.data?.data ?? null);
      const prev = await api.post("/financials/billing-run/preview", {
        month, year, include_meal_charges: includeMeal,
      });
      setPreview(prev.data?.data ?? null);
    } catch (e) {
      setError(errMsg(e, "Billing run failed — no invoices were created."));
    } finally { setConfirming(false); }
  };

  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  return (
    <div>
      <Breadcrumbs items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Financials", href: "/dashboard/financials" },
        { label: "Generate monthly bills" },
      ]} />
      <PageHeader
        eyebrow="Billing run"
        title="Generate monthly bills"
        subtitle="Preview every resident's bill — pro-rata rent, meal plan, pending charges and late fees — then confirm. Already-generated residents are skipped, so re-running is safe."
        illustration="billing"
      />

      <FormSection title="Billing period"
        description="Due date and late-fee rules come from Billing settings.">
        <Field label="Month" required>
          <select className="input" value={month}
            onChange={(e) => setMonth(Number(e.target.value))}>
            {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </Field>
        <Field label="Year" required>
          <select className="input" value={year}
            onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Field>
        <Field label="Meal plan charges"
          hint="Adds each resident's opted meal plan, pro-rated for mid-month joins.">
          <label className="flex items-center gap-2 pt-2 text-sm font-medium text-textPrimary">
            <input type="checkbox" checked={includeMeal}
              onChange={(e) => setIncludeMeal(e.target.checked)} />
            Include meal plan in this run
          </label>
        </Field>
        <Field label="Due date">
          <p className="pt-2 text-sm font-semibold text-textPrimary">
            {preview ? fmtDate(preview.due_date) : "—"}
          </p>
        </Field>
      </FormSection>

      <Notice text={error} tone="error" />

      {report && (
        <Card className="mb-5 border-green2-100 bg-green2-50 px-5 py-4">
          <h3 className="flex items-center gap-2 font-display font-bold text-textPrimary">
            <CheckCircle2 size={18} className="text-green2-600" aria-hidden />
            Billing run complete — {report.generated} invoice(s) generated
            ({inr(report.total_billed)}), {report.skipped} skipped
          </h3>
          {report.created.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm text-textSecondary">
              {report.created.map((c) => (
                <li key={c.id}>
                  <Link className="font-semibold text-primary-700 hover:underline"
                    href={`/dashboard/financials/invoices/${c.id}`}>
                    {c.invoice_number}
                  </Link>{" "}
                  — {c.resident_name} · {inr(c.total_amount)} (draft)
                </li>
              ))}
            </ul>
          )}
          {report.skipped_residents.length > 0 && (
            <p className="mt-2 text-sm text-textSecondary">
              Skipped: {report.skipped_residents
                .map((s) => `${s.resident_name} (${s.reason})`).join("; ")}
            </p>
          )}
          <Link href="/dashboard/financials"
            className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
            Review invoices & mark sent <ArrowRight size={14} aria-hidden />
          </Link>
        </Card>
      )}

      {loading ? (
        <Card className="px-5 py-8"><div className="skeleton h-40 w-full" /></Card>
      ) : !preview || (preview.lines.length === 0 && preview.skipped.length === 0) ? (
        <EmptyState illustration="billing" title="No billable residents"
          message="There are no active residents for this period. Add residents first, then run billing." />
      ) : (
        <>
          {preview.lines.length > 0 ? (
            <Card className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
                <h3 className="font-display font-bold text-textPrimary">
                  Preview — {MONTHS[month - 1]} {year}
                </h3>
                <span className="text-sm text-textSecondary">
                  {preview.totals.residents} resident(s) · total{" "}
                  <span className="font-bold text-textPrimary">{inr(preview.totals.total)}</span>
                </span>
              </div>
              <div className="table-wrap !border-0">
                <table className="table">
                  <thead><tr>
                    <th>Resident</th><th>Rent</th><th>Meal plan</th>
                    <th>Pending charges</th><th>Late fee</th><th>Total</th>
                  </tr></thead>
                  <tbody>
                    {preview.lines.map((l) => (
                      <tr key={l.resident_id}>
                        <td>{l.resident_name}
                          <span className="block text-xs text-textSecondary">
                            Room {l.room}
                            {l.pro_rata
                              ? ` · joined ${fmtDate(l.check_in_date)} · pro-rata ${l.occupied_days}/${l.days_in_month} days`
                              : ""}
                          </span></td>
                        <td>{inr(l.rent_amount)}
                          {l.pro_rata && (
                            <span className="block text-xs text-textSecondary">
                              of {inr(l.monthly_rent)}/mo</span>)}</td>
                        <td>{l.meal_amount ? inr(l.meal_amount) : "—"}</td>
                        <td>{l.other_charges ? inr(l.other_charges) : "—"}
                          {l.charges.length > 0 && (
                            <span className="block text-xs text-textSecondary">
                              {l.charges.map((c) => `${c.description} ${inr(c.amount)}`).join("; ")}
                            </span>)}</td>
                        <td>{l.late_fee ? inr(l.late_fee) : "—"}
                          {l.previous_overdue_balance > 0 && (
                            <span className="block text-xs text-rose2-600">
                              on {inr(l.previous_overdue_balance)} overdue</span>)}</td>
                        <td className="font-bold text-textPrimary">{inr(l.total_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-border font-bold text-textPrimary">
                      <td>Totals</td>
                      <td>{inr(preview.totals.rent)}</td>
                      <td>{inr(preview.totals.meal)}</td>
                      <td>{inr(preview.totals.other_charges)}</td>
                      <td>{inr(preview.totals.late_fee)}</td>
                      <td>{inr(preview.totals.total)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3">
                <p className="text-sm text-textSecondary">
                  Invoices are created as <strong>drafts</strong> due {fmtDate(preview.due_date)}.
                  Pending charges are attached to each invoice.
                </p>
                <Button className="ml-auto" loading={confirming} onClick={confirm}>
                  <Receipt size={16} aria-hidden />
                  Confirm — generate {preview.totals.residents} invoice(s)
                </Button>
              </div>
            </Card>
          ) : (
            <EmptyState illustration="billing" title="Everyone is already billed"
              message={`All residents already have a ${MONTHS[month - 1]} ${year} invoice. Nothing to generate — re-running never creates duplicates.`} />
          )}

          {preview.skipped.length > 0 && (
            <Card className="mt-5 px-5 py-4">
              <h3 className="flex items-center gap-2 font-display font-bold text-textPrimary">
                <SkipForward size={16} className="text-textMuted" aria-hidden />
                Skipped — already generated ({preview.skipped.length})
              </h3>
              <ul className="mt-2 space-y-1 text-sm text-textSecondary">
                {preview.skipped.map((s) => (
                  <li key={s.resident_id}>
                    {s.resident_name} (Room {s.room}) — {s.reason}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
