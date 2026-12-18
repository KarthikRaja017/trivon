"use client";

/** Financials console — invoices, dues, payments, deposits, expenses, P&L. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, ArrowRight, IndianRupee, PiggyBank, Plus, Receipt,
  TrendingUp, Wallet,
} from "lucide-react";
import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip,
  XAxis, YAxis,
} from "recharts";
import api from "../../../../lib/axios";
import { fmtDate, inr, titleCase } from "../../../../lib/format";
import { usePGStore } from "../../../../store/pgStore";
import { Button, Card, EmptyState, PageHeader } from "../../../../components/ui/primitives";
import {
  Breadcrumbs, DataTable, KpiStrip, StatusPill, Tabs,
} from "../../../../components/ui/industrial";
import {
  BillingSettingsPanel, EXPENSE_CATEGORIES, MONTHS, Notice, RazorpayNotice,
  categoryLabel, errMsg, moneyCell,
  type Deposit, type Expense, type Invoice, type Overview, type Payment,
} from "../../../../components/financials/finUi";

interface DuesBucket {
  bucket: string; amount: number; invoice_count: number;
  residents: {
    invoice_id: string; invoice_number: string; resident_name: string;
    room: string; balance: number; due_date: string; days_overdue: number;
    billing_label: string;
  }[];
}

interface Pnl {
  current: {
    label: string; income_collected: number; billed: number;
    expenses: number; net: number;
    expenses_by_category: { category: string; amount: number }[];
  };
  trend: { label: string; month: string; income: number; expenses: number; net: number }[];
}

const TABS = [
  { key: "invoices", label: "Invoices" },
  { key: "dues", label: "Dues" },
  { key: "payments", label: "Payments" },
  { key: "deposits", label: "Deposits" },
  { key: "expenses", label: "Expenses" },
  { key: "pnl", label: "P&L" },
  { key: "settings", label: "Billing settings" },
];

export default function FinancialsPage() {
  const currentPG = usePGStore((s) => s.currentPG);
  const [tab, setTab] = useState("invoices");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [deposits, setDeposits] = useState<Deposit[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [expenseTotals, setExpenseTotals] = useState<{ category: string; amount: number }[]>([]);
  const [dues, setDues] = useState<DuesBucket[]>([]);
  const [pnl, setPnl] = useState<Pnl | null>(null);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [refundFor, setRefundFor] = useState<Deposit | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [ov, inv, pay, dep, exp, due, pnlRes] = await Promise.all([
        api.get("/financials/overview"),
        api.get("/financials/invoices", { params: { per_page: 500 } }),
        api.get("/financials/payments", { params: { per_page: 500 } }),
        api.get("/financials/deposits"),
        api.get("/financials/expenses", { params: { per_page: 500 } }),
        api.get("/financials/dues-ageing"),
        api.get("/financials/pnl"),
      ]);
      setOverview(ov.data?.data ?? null);
      setInvoices(inv.data?.data?.invoices ?? []);
      setPayments(pay.data?.data?.payments ?? []);
      setDeposits(dep.data?.data ?? []);
      setExpenses(exp.data?.data?.expenses ?? []);
      setExpenseTotals(exp.data?.data?.category_totals ?? []);
      setDues(due.data?.data?.buckets ?? []);
      setPnl(pnlRes.data?.data ?? null);
    } catch (e) {
      setError(errMsg(e, "Could not load financials. Is the backend running?"));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load, currentPG?.id]);

  const bulk = async (rows: Invoice[], action: "bulk-send" | "reminders") => {
    setNotice(null);
    try {
      const res = await api.post(`/financials/invoices/${action}`, {
        invoice_ids: rows.map((r) => r.id),
      });
      setNotice(res.data?.message ?? "Done.");
      await load();
    } catch (e) { setNotice(errMsg(e, "Bulk action failed.")); }
  };

  const monthOptions = useMemo(() => {
    const seen = new Map<string, string>();
    invoices.forEach((i) => seen.set(
      `${i.billing_year}-${i.billing_month}`, i.billing_label));
    return Array.from(seen.entries()).map(([value, label]) => ({ value, label }));
  }, [invoices]);

  const depositTotals = useMemo(() => ({
    held: deposits.reduce((s, d) => s + d.held, 0),
    refunded: deposits.reduce((s, d) => s + d.refunded, 0),
    balance: deposits.reduce((s, d) => s + d.balance, 0),
  }), [deposits]);

  const now = new Date();
  const monthLabel = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`;

  return (
    <div>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Financials" }]} />
      <PageHeader
        eyebrow="Billing & collections"
        title="Financials"
        subtitle={currentPG
          ? `Invoices, dues, deposits and P&L for ${currentPG.name}`
          : "Invoices, dues, deposits and P&L"}
        illustration="billing"
        actions={
          <>
            <Link href="/dashboard/financials/expenses/new">
              <Button variant="secondary"><Plus size={16} aria-hidden /> Add expense</Button>
            </Link>
            <Link href="/dashboard/financials/generate">
              <Button><Receipt size={16} aria-hidden /> Generate monthly bills</Button>
            </Link>
          </>
        }
      />

      <KpiStrip kpis={[
        {
          label: `Billed · ${monthLabel}`,
          value: overview ? inr(overview.billed_this_month) : "—",
          sub: "Invoices raised for this month",
          icon: <Receipt size={16} className="text-primary-500" aria-hidden />,
        },
        {
          label: `Collected · ${monthLabel}`,
          value: overview ? inr(overview.collected_this_month) : "—",
          sub: overview?.collection_rate != null
            ? `${overview.collection_rate}% of this month's billing`
            : "Verified payments received",
          icon: <Wallet size={16} className="text-green2-600" aria-hidden />,
        },
        {
          label: "Outstanding",
          value: overview ? inr(overview.outstanding) : "—",
          sub: "Open invoice balances, all months",
          icon: <IndianRupee size={16} className="text-amber2-600" aria-hidden />,
        },
        {
          label: "Overdue",
          value: overview ? inr(overview.overdue_amount) : "—",
          sub: overview ? `${overview.overdue_count} invoice(s) past due date` : "",
          icon: <AlertTriangle size={16} className="text-rose2-600" aria-hidden />,
        },
      ]} />

      <RazorpayNotice />
      <Notice text={notice} tone="success" />
      {overview && overview.unverified_payments_amount > 0 && (
        <Notice text={`${inr(overview.unverified_payments_amount)} in resident-submitted payments is awaiting verification — open the invoice to verify it into collections.`} />
      )}

      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === "invoices" && (
        <DataTable<Invoice>
          rows={invoices} loading={loading} error={error} onRetry={load}
          exportName="invoices.csv"
          searchKeys={(r) => `${r.invoice_number} ${r.resident_name} ${r.room}`}
          filters={[
            {
              key: "status", label: "Status",
              options: ["draft", "sent", "partially_paid", "overdue", "paid", "waived", "cancelled"]
                .map((s) => ({ value: s, label: titleCase(s) })),
            },
            { key: "month", label: "Month", options: monthOptions },
          ]}
          filterFn={(r, active) =>
            (!active.status || (active.status === "overdue"
              ? r.days_overdue > 0 && r.balance > 0
              : r.status === active.status)) &&
            (!active.month || `${r.billing_year}-${r.billing_month}` === active.month)}
          rowHref={(r) => `/dashboard/financials/invoices/${r.id}`}
          bulkActions={[
            { label: "Mark sent", onClick: (rows) => void bulk(rows, "bulk-send") },
            { label: "Queue reminder (in-app)", onClick: (rows) => void bulk(rows, "reminders") },
          ]}
          emptyTitle="No invoices yet"
          emptyMessage="Generate this month's bills to create invoices for every active resident."
          columns={[
            { key: "invoice_number", header: "Invoice", sortable: true,
              render: (r) => <span className="font-semibold text-primary-700">{r.invoice_number}</span> },
            { key: "resident_name", header: "Resident", sortable: true,
              render: (r) => (<span>{r.resident_name}
                <span className="block text-xs text-textSecondary">Room {r.room}</span></span>) },
            { key: "billing_label", header: "Month", sortable: true,
              value: (r) => r.billing_year * 12 + r.billing_month },
            { key: "total_amount", header: "Total", sortable: true,
              value: (r) => r.total_amount, render: (r) => moneyCell(r.total_amount) },
            { key: "amount_paid", header: "Paid", sortable: true,
              value: (r) => r.amount_paid, render: (r) => inr(r.amount_paid) },
            { key: "balance", header: "Balance", sortable: true,
              value: (r) => r.balance,
              render: (r) => r.balance > 0
                ? <span className="font-semibold text-rose2-600">{inr(r.balance)}</span>
                : inr(0) },
            { key: "due_date", header: "Due date", sortable: true,
              render: (r) => fmtDate(r.due_date) },
            { key: "ageing_bucket", header: "Ageing",
              render: (r) => r.balance > 0 ? r.ageing_bucket : "—" },
            { key: "status", header: "Status",
              render: (r) => <StatusPill status={r.status} /> },
          ]}
        />
      )}

      {tab === "dues" && (
        <div>
          <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
            {dues.map((b) => (
              <Card key={b.bucket} className="px-4 py-3.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">
                  {b.bucket === "Not due" ? "Not due yet" : `Overdue ${b.bucket}`}
                </p>
                <p className={`mt-1 font-display text-2xl font-extrabold leading-none ${
                  b.bucket === "30+ days" && b.amount > 0 ? "text-rose2-600" : "text-textPrimary"}`}>
                  {inr(b.amount)}
                </p>
                <p className="mt-1 text-xs text-textSecondary">
                  {b.invoice_count} invoice{b.invoice_count === 1 ? "" : "s"}
                </p>
              </Card>
            ))}
          </div>
          {dues.every((b) => b.invoice_count === 0) ? (
            <EmptyState illustration="billing" title="No dues outstanding"
              message="Every sent invoice is fully paid. New dues appear here as soon as bills are sent." />
          ) : dues.filter((b) => b.residents.length > 0).map((b) => (
            <Card key={b.bucket} className="mb-4 overflow-hidden">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <h3 className="font-display font-bold text-textPrimary">
                  {b.bucket === "Not due" ? "Not due yet" : `Overdue ${b.bucket}`}
                </h3>
                <span className="font-semibold text-textPrimary">{inr(b.amount)}</span>
              </div>
              <div className="table-wrap !border-0">
                <table className="table">
                  <thead><tr>
                    <th>Resident</th><th>Invoice</th><th>Month</th>
                    <th>Due date</th><th>Days overdue</th><th>Balance</th><th />
                  </tr></thead>
                  <tbody>
                    {b.residents.map((r) => (
                      <tr key={r.invoice_id}>
                        <td>{r.resident_name}
                          <span className="block text-xs text-textSecondary">Room {r.room}</span></td>
                        <td className="font-semibold text-primary-700">{r.invoice_number}</td>
                        <td>{r.billing_label}</td>
                        <td>{fmtDate(r.due_date)}</td>
                        <td>{r.days_overdue > 0 ? r.days_overdue : "—"}</td>
                        <td className="font-semibold text-rose2-600">{inr(r.balance)}</td>
                        <td>
                          <Link href={`/dashboard/financials/invoices/${r.invoice_id}`}
                            className="inline-flex items-center gap-1 text-sm font-semibold text-primary-700 hover:underline">
                            Open <ArrowRight size={13} aria-hidden />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "payments" && (
        <>
          {receipt && (
            <Card className="mb-5 px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="eyebrow">Receipt {receipt.receipt_number}</p>
                  <p className="font-display text-xl font-extrabold text-textPrimary">
                    {inr(receipt.amount_paid)} from {receipt.resident_name}
                  </p>
                  <p className="mt-1 text-sm text-textSecondary">
                    {fmtDate(receipt.payment_date)} · {titleCase(receipt.payment_method)}
                    {receipt.transaction_reference ? ` · Ref ${receipt.transaction_reference}` : ""}
                    {" "}· Invoice {receipt.invoice_number} · Room {receipt.room}
                    {receipt.collected_by_name ? ` · Collected by ${receipt.collected_by_name}` : ""}
                  </p>
                  <p className="mt-1 text-sm">
                    {receipt.is_verified
                      ? <span className="font-semibold text-green2-600">Verified — counted in collections</span>
                      : <span className="font-semibold text-amber2-600">Awaiting verification</span>}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Link href={`/dashboard/financials/invoices/${receipt.invoice_id}`}>
                    <Button variant="secondary" size="sm">Open invoice</Button>
                  </Link>
                  <Button variant="ghost" size="sm" onClick={() => setReceipt(null)}>Close</Button>
                </div>
              </div>
            </Card>
          )}
          <DataTable<Payment>
            rows={payments} loading={loading} error={error} onRetry={load}
            exportName="payments.csv"
            searchKeys={(r) => `${r.receipt_number} ${r.resident_name} ${r.invoice_number} ${r.transaction_reference ?? ""}`}
            filters={[{
              key: "method", label: "Method",
              options: ["upi", "cash", "bank_transfer", "cheque", "online"]
                .map((m) => ({ value: m, label: titleCase(m) })),
            }]}
            filterFn={(r, active) => !active.method || r.payment_method === active.method}
            emptyTitle="No payments recorded"
            emptyMessage="Record a payment from an invoice page and it will appear here with its receipt number."
            columns={[
              { key: "receipt_number", header: "Receipt", sortable: true,
                render: (r) => (
                  <button className="font-semibold text-primary-700 hover:underline"
                    onClick={(e) => { e.stopPropagation(); setReceipt(r); }}>
                    {r.receipt_number}
                  </button>) },
              { key: "resident_name", header: "Resident", sortable: true,
                render: (r) => (<span>{r.resident_name}
                  <span className="block text-xs text-textSecondary">Room {r.room}</span></span>) },
              { key: "invoice_number", header: "Invoice" },
              { key: "payment_date", header: "Date", sortable: true,
                render: (r) => fmtDate(r.payment_date) },
              { key: "payment_method", header: "Method",
                render: (r) => titleCase(r.payment_method) },
              { key: "transaction_reference", header: "Reference",
                render: (r) => r.transaction_reference || "—" },
              { key: "amount_paid", header: "Amount", sortable: true,
                value: (r) => r.amount_paid, render: (r) => moneyCell(r.amount_paid) },
              { key: "is_verified", header: "Status",
                render: (r) => <StatusPill status={r.is_verified ? "verified" : "pending"} /> },
            ]}
          />
        </>
      )}

      {tab === "deposits" && (
        <>
          <KpiStrip kpis={[
            { label: "Deposits held", value: inr(depositTotals.held),
              sub: "Total collected from residents",
              icon: <PiggyBank size={16} className="text-violet2-600" aria-hidden /> },
            { label: "Refunded", value: inr(depositTotals.refunded),
              sub: "Returned to residents so far" },
            { label: "Balance held", value: inr(depositTotals.balance),
              sub: "Still refundable after deductions" },
            { label: "Residents", value: deposits.length,
              sub: "With a deposit on record" },
          ]} />
          {refundFor && (
            <RefundPanel deposit={refundFor}
              onClose={() => setRefundFor(null)}
              onDone={async (msg) => { setRefundFor(null); setNotice(msg); await load(); }} />
          )}
          <DataTable<Deposit>
            rows={deposits} loading={loading} error={error} onRetry={load}
            exportName="deposits.csv"
            searchKeys={(r) => `${r.resident_name} ${r.room}`}
            filters={[{
              key: "status", label: "Status",
              options: ["held", "partially_refunded", "fully_refunded"]
                .map((s) => ({ value: s, label: titleCase(s) })),
            }]}
            filterFn={(r, active) => !active.status || r.status === active.status}
            emptyTitle="No deposits on record"
            emptyMessage="Security deposits from resident profiles appear here automatically."
            columns={[
              { key: "resident_name", header: "Resident", sortable: true,
                render: (r) => (<span>{r.resident_name}
                  <span className="block text-xs text-textSecondary">
                    Room {r.room} · {titleCase(r.resident_status)}</span></span>) },
              { key: "held", header: "Held", sortable: true,
                value: (r) => r.held, render: (r) => moneyCell(r.held) },
              { key: "refunded", header: "Refunded", sortable: true,
                value: (r) => r.refunded, render: (r) => inr(r.refunded) },
              { key: "deduction_amount", header: "Deductions",
                value: (r) => r.deduction_amount, render: (r) => inr(r.deduction_amount) },
              { key: "balance", header: "Balance", sortable: true,
                value: (r) => r.balance, render: (r) => moneyCell(r.balance) },
              { key: "status", header: "Status",
                render: (r) => <StatusPill status={r.status} /> },
              { key: "actions", header: "",
                render: (r) => r.balance > 0 ? (
                  <Button size="sm" variant="secondary"
                    disabled={r.resident_status !== "checked_out"}
                    title={r.resident_status !== "checked_out"
                      ? "Refund unlocks after the resident checks out" : undefined}
                    onClick={(e) => { e.stopPropagation(); setRefundFor(r); }}>
                    Refund
                  </Button>) : null },
            ]}
          />
          <p className="mt-3 text-xs text-textSecondary">
            Refunds unlock after checkout and support itemised deductions
            (damage, cleaning, unpaid dues).
          </p>
        </>
      )}

      {tab === "expenses" && (
        <>
          {expenseTotals.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-2">
              {expenseTotals.map((t) => (
                <span key={t.category}
                  className="rounded-full border border-border bg-white px-3 py-1.5 text-[13px] text-textSecondary">
                  {categoryLabel(t.category)}{" "}
                  <span className="font-bold text-textPrimary">{inr(t.amount)}</span>
                </span>
              ))}
            </div>
          )}
          <DataTable<Expense>
            rows={expenses} loading={loading} error={error} onRetry={load}
            exportName="expenses.csv"
            searchKeys={(r) => `${r.description} ${r.category} ${r.vendor_name ?? ""}`}
            filters={[{
              key: "category", label: "Category",
              options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c) })),
            }]}
            filterFn={(r, active) => !active.category || r.category === active.category}
            emptyTitle="No expenses recorded"
            emptyMessage="Log grocery, electricity, salaries and other outflows to see a real P&L."
            toolbarExtra={
              <Link href="/dashboard/financials/expenses/new">
                <Button size="sm"><Plus size={14} aria-hidden /> Add expense</Button>
              </Link>
            }
            columns={[
              { key: "expense_date", header: "Date", sortable: true,
                render: (r) => fmtDate(r.expense_date) },
              { key: "category", header: "Category", sortable: true,
                render: (r) => categoryLabel(r.category) },
              { key: "description", header: "Description",
                render: (r) => (<span>{r.description}
                  {r.vendor_name && (
                    <span className="block text-xs text-textSecondary">{r.vendor_name}</span>)}</span>) },
              { key: "payment_method", header: "Paid via",
                render: (r) => titleCase(r.payment_method) },
              { key: "paid_by", header: "Paid by", render: (r) => r.paid_by || "—" },
              { key: "amount", header: "Amount", sortable: true,
                value: (r) => r.amount, render: (r) => moneyCell(r.amount) },
            ]}
          />
        </>
      )}

      {tab === "pnl" && pnl && (
        <div>
          <KpiStrip kpis={[
            { label: `Income collected · ${pnl.current.label}`,
              value: inr(pnl.current.income_collected),
              sub: `Billed ${inr(pnl.current.billed)}`,
              icon: <TrendingUp size={16} className="text-green2-600" aria-hidden /> },
            { label: "Expenses", value: inr(pnl.current.expenses),
              sub: "All categories this month" },
            { label: "Net", value: inr(pnl.current.net),
              sub: pnl.current.net >= 0 ? "Surplus this month" : "Deficit this month" },
            { label: "Expense categories",
              value: pnl.current.expenses_by_category.length,
              sub: "With spend this month" },
          ]} />
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
            <Card className="px-5 py-4 lg:col-span-3">
              <h3 className="font-display font-bold text-textPrimary">
                Income vs expenses — last 6 months
              </h3>
              <p className="mb-3 text-xs text-textSecondary">
                Collected income (verified payments) against recorded expenses.
              </p>
              {pnl.trend.every((t) => t.income === 0 && t.expenses === 0) ? (
                <EmptyState illustration="analytics" title="No financial activity yet"
                  message="Record payments and expenses and the 6-month trend will build itself from real data." />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pnl.trend}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }}
                        tickFormatter={(v: number) => `₹${Math.round(v / 1000)}k`} />
                      <Tooltip formatter={(v: number, name: string) => [inr(v), titleCase(name)]} />
                      <Legend />
                      <Bar dataKey="income" name="Income collected" fill="#16A34A" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="expenses" name="Expenses" fill="#FF6B00" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
            <Card className="px-5 py-4 lg:col-span-2">
              <h3 className="font-display font-bold text-textPrimary">
                Expenses by category · {pnl.current.label}
              </h3>
              {pnl.current.expenses_by_category.length === 0 ? (
                <p className="py-8 text-center text-sm text-textSecondary">
                  No expenses recorded this month.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {[...pnl.current.expenses_by_category]
                    .sort((a, b) => b.amount - a.amount).map((c) => (
                      <li key={c.category}>
                        <div className="flex justify-between text-sm">
                          <span className="text-textSecondary">{categoryLabel(c.category)}</span>
                          <span className="font-semibold text-textPrimary">{inr(c.amount)}</span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary-500"
                            style={{ width: `${pnl.current.expenses
                              ? Math.round(c.amount / pnl.current.expenses * 100) : 0}%` }} />
                        </div>
                      </li>
                    ))}
                </ul>
              )}
              <div className="mt-4 border-t border-border pt-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-textSecondary">Income collected</span>
                  <span className="font-semibold text-green2-600">{inr(pnl.current.income_collected)}</span>
                </div>
                <div className="mt-1 flex justify-between">
                  <span className="text-textSecondary">Expenses</span>
                  <span className="font-semibold text-rose2-600">−{inr(pnl.current.expenses)}</span>
                </div>
                <div className="mt-1 flex justify-between font-display text-base font-extrabold text-textPrimary">
                  <span>Net</span><span>{inr(pnl.current.net)}</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === "settings" && <BillingSettingsPanel onSaved={load} />}
    </div>
  );
}

/** Inline deposit-refund form with itemised deductions. */
function RefundPanel({ deposit, onClose, onDone }: {
  deposit: Deposit; onClose: () => void; onDone: (msg: string) => void;
}) {
  const [rows, setRows] = useState<{ label: string; amount: string }[]>([
    { label: "", amount: "" },
  ]);
  const [refundDate, setRefundDate] = useState(new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deductionTotal = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const refundAmount = Math.max(deposit.balance - deductionTotal, 0);

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const res = await api.post(`/financials/deposits/${deposit.id}/refund`, {
        refund_date: refundDate,
        deductions: rows
          .filter((r) => Number(r.amount) > 0)
          .map((r) => ({ label: r.label || "Deduction", amount: Number(r.amount) })),
      });
      onDone(`Refunded ${inr(refundAmount)} to ${deposit.resident_name}` +
        (deductionTotal ? ` after ${inr(deductionTotal)} deductions.` : ".") +
        ` ${res.data?.message ?? ""}`);
    } catch (e) {
      setError(errMsg(e, "Refund failed."));
    } finally { setBusy(false); }
  };

  return (
    <Card className="mb-5 px-5 py-4">
      <h3 className="font-display font-bold text-textPrimary">
        Refund deposit — {deposit.resident_name}
      </h3>
      <p className="mt-0.5 text-sm text-textSecondary">
        Balance held {inr(deposit.balance)} (held {inr(deposit.held)},
        already refunded {inr(deposit.refunded)},
        deductions so far {inr(deposit.deduction_amount)}).
        Add deductions; the resident gets the rest.
      </p>
      <Notice text={error} tone="error" />
      <div className="mt-3 space-y-2">
        {rows.map((r, i) => (
          <div key={i} className="flex gap-2">
            <input className="input flex-1" placeholder="Deduction label (e.g. Wall damage)"
              value={r.label} aria-label="Deduction label"
              onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
            <input className="input !w-36" type="number" min={0} placeholder="₹ Amount"
              value={r.amount} aria-label="Deduction amount"
              onChange={(e) => setRows(rows.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} />
          </div>
        ))}
        <Button variant="ghost" size="sm"
          onClick={() => setRows([...rows, { label: "", amount: "" }])}>
          <Plus size={14} aria-hidden /> Add deduction
        </Button>
      </div>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <label className="block">
          <span className="label">Refund date</span>
          <input className="input !w-auto" type="date" value={refundDate}
            onChange={(e) => setRefundDate(e.target.value)} />
        </label>
        <p className="pb-2 text-sm text-textSecondary">
          Deductions <span className="font-bold text-textPrimary">{inr(deductionTotal)}</span>
          {" · "}Refund to resident{" "}
          <span className="font-bold text-green2-600">{inr(refundAmount)}</span>
        </p>
        <span className="ml-auto flex gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={busy} disabled={deductionTotal > deposit.balance}
            onClick={submit}>
            Refund {inr(refundAmount)}
          </Button>
        </span>
      </div>
    </Card>
  );
}
