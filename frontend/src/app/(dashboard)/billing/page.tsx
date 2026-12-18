"use client";

/** My bills (resident): invoice list, itemised detail, payment history
 * with receipts. Online payment honestly disabled until Razorpay keys. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, IndianRupee, ReceiptText } from "lucide-react";
import api from "../../../lib/axios";
import { fmtDate, inr, inr2, titleCase } from "../../../lib/format";
import { useAuthStore } from "../../../store/authStore";
import { Button, Card, EmptyState, ErrorState, PageHeader } from "../../../components/ui/primitives";
import { Breadcrumbs, DataTable, KpiStrip, StatusPill } from "../../../components/ui/industrial";
import { errMsg, type Invoice, type Payment } from "../../../components/dashboard/types";

interface Charge { id: string; charge_type: string; description: string; amount: number; charge_date: string }
interface InvoiceDetail extends Invoice { itemised_charges: Charge[]; payments: Payment[] }

const monthName = (m: number, y: number) =>
  new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

export default function BillingPage() {
  const { user } = useAuthStore();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [detail, setDetail] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (user && user.role !== "resident") { setLoading(false); return; }
    setLoading(true); setError(null);
    try {
      const res = await api.get("/resident-experience/my-bills");
      setInvoices(res.data.data.invoices);
      setPayments(res.data.data.payments);
    } catch (e) {
      setError(errMsg(e, "Could not load your bills. Try again."));
    } finally { setLoading(false); }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const openDetail = async (inv: Invoice) => {
    try {
      const res = await api.get(`/resident-experience/my-bills/${inv.id}`);
      setDetail(res.data.data);
    } catch (e) {
      setError(errMsg(e, "Could not load that invoice."));
    }
  };

  if (user && user.role !== "resident") {
    return (
      <div>
        <PageHeader title="Billing" illustration="billing"
          subtitle="Resident bills live here. For property-wide invoicing and collections, use Financials." />
        <Link href="/dashboard/financials" className="btn-primary">Open Financials</Link>
      </div>
    );
  }

  const outstanding = invoices.reduce((s, i) => s + i.balance, 0);
  const paidTotal = payments.reduce((s, p) => s + p.amount_paid, 0);
  const nextDue = invoices.filter((i) => i.balance > 0)
    .sort((a, b) => a.due_date.localeCompare(b.due_date))[0];

  return (
    <div>
      <Breadcrumbs items={[{ label: "Home", href: "/dashboard" }, { label: "My bills" }]} />
      <PageHeader title="My bills" illustration="billing"
        subtitle="Your invoices, balances and payment receipts." />

      <KpiStrip kpis={[
        { label: "Outstanding", value: inr(outstanding),
          sub: nextDue ? `Next due ${fmtDate(nextDue.due_date)}` : "Nothing due",
          icon: <IndianRupee size={16} className="text-rose2-600" aria-hidden /> },
        { label: "Paid so far", value: inr(paidTotal),
          sub: `${payments.length} payment${payments.length === 1 ? "" : "s"} recorded` },
        { label: "Invoices", value: invoices.length,
          sub: `${invoices.filter((i) => i.status === "paid").length} fully paid` },
        { label: "Online payment", value: "Not connected",
          sub: "Pay at office/UPI; owner records it" },
      ]} />

      {detail ? (
        <Card className="p-5">
          <button onClick={() => setDetail(null)}
            className="mb-4 flex items-center gap-1.5 text-sm font-semibold text-primary-700">
            <ArrowLeft size={15} aria-hidden /> Back to all bills
          </button>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-textPrimary">{detail.invoice_number}</h2>
              <p className="text-sm text-textSecondary">
                {monthName(detail.billing_month, detail.billing_year)} · due {fmtDate(detail.due_date)}
              </p>
            </div>
            <StatusPill status={detail.status} />
          </div>

          <dl className="mt-5 divide-y divide-border text-sm">
            {[
              ["Rent", detail.rent_amount],
              ["Meals", detail.meal_amount],
              ["Other charges", detail.other_charges],
              ["Late fee", detail.late_fee],
              ["Discount", -detail.discount],
            ].filter(([, v]) => Number(v) !== 0).map(([label, v]) => (
              <div key={String(label)} className="flex justify-between py-2.5">
                <dt className="text-textSecondary">{label}</dt>
                <dd className="font-semibold text-textPrimary">{inr2(Number(v))}</dd>
              </div>
            ))}
            <div className="flex justify-between py-2.5">
              <dt className="font-bold text-textPrimary">Total</dt>
              <dd className="font-display font-extrabold text-textPrimary">{inr2(detail.total_amount)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="text-textSecondary">Paid</dt>
              <dd className="font-semibold text-green2-600">{inr2(detail.amount_paid)}</dd>
            </div>
            <div className="flex justify-between py-2.5">
              <dt className="font-bold text-textPrimary">Balance</dt>
              <dd className="font-display font-extrabold text-primary-700">{inr2(detail.balance)}</dd>
            </div>
          </dl>

          {detail.itemised_charges.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-bold text-textPrimary">Itemised charges</h3>
              <ul className="mt-2 divide-y divide-border text-sm">
                {detail.itemised_charges.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3 py-2">
                    <span className="text-textSecondary">
                      {c.description} <span className="text-textMuted">({titleCase(c.charge_type)} · {fmtDate(c.charge_date)})</span>
                    </span>
                    <span className="font-semibold text-textPrimary">{inr2(c.amount)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {detail.payments.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-bold text-textPrimary">Payments against this invoice</h3>
              <ul className="mt-2 divide-y divide-border text-sm">
                {detail.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="text-textSecondary">
                      {fmtDate(p.payment_date)} · {titleCase(p.payment_method)} · receipt {p.receipt_number}
                      {p.transaction_reference ? ` · ref ${p.transaction_reference}` : ""}
                    </span>
                    <span className="font-semibold text-green2-600">{inr2(p.amount_paid)}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {detail.balance > 0 && (
            <div className="mt-5 rounded-xl border border-amber2-100 bg-amber2-50 px-4 py-3">
              <Button disabled>Pay {inr(detail.balance)} online</Button>
              <p className="mt-2 text-sm text-textSecondary">
                Online payment not connected yet — pay at office/UPI and the owner will record it against this invoice.
              </p>
            </div>
          )}
        </Card>
      ) : (
        <>
          <DataTable<Invoice>
            rows={invoices} loading={loading} error={error} onRetry={load}
            emptyTitle="No invoices yet"
            emptyMessage="When your PG raises your first invoice it will appear here."
            searchKeys={(i) => `${i.invoice_number} ${i.status}`}
            exportName="my-bills.csv"
            filters={[{ key: "status", label: "Status", options: [
              { value: "paid", label: "Paid" }, { value: "sent", label: "Sent" },
              { value: "partially_paid", label: "Partially paid" },
              { value: "overdue", label: "Overdue" },
            ] }]}
            filterFn={(i, f) => !f.status || i.status === f.status}
            columns={[
              { key: "invoice_number", header: "Invoice", sortable: true,
                render: (i) => (
                  <button className="font-semibold text-primary-700 hover:underline" onClick={() => openDetail(i)}>
                    {i.invoice_number}
                  </button>) },
              { key: "period", header: "Period", sortable: true,
                value: (i) => i.billing_year * 100 + i.billing_month,
                render: (i) => monthName(i.billing_month, i.billing_year) },
              { key: "due_date", header: "Due date", sortable: true, render: (i) => fmtDate(i.due_date) },
              { key: "total_amount", header: "Total", sortable: true, value: (i) => i.total_amount,
                render: (i) => inr(i.total_amount) },
              { key: "balance", header: "Balance", sortable: true, value: (i) => i.balance,
                render: (i) => <span className={i.balance > 0 ? "font-bold text-primary-700" : ""}>{inr(i.balance)}</span> },
              { key: "status", header: "Status", render: (i) => <StatusPill status={i.status} /> },
            ]}
          />

          <Card className="mt-4 p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
              <ReceiptText size={17} className="text-primary-600" aria-hidden /> Payment history &amp; receipts
            </h2>
            {payments.length === 0 ? (
              <EmptyState illustration="billing" title="No payments recorded yet"
                message="Payments the owner records for you will show here with receipt numbers." />
            ) : (
              <ul className="mt-3 divide-y divide-border">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <span>
                      <span className="font-semibold text-textPrimary">{p.receipt_number}</span>{" "}
                      <span className="text-textSecondary">
                        {fmtDate(p.payment_date)} · {titleCase(p.payment_method)}
                        {p.transaction_reference ? ` · ref ${p.transaction_reference}` : ""}
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-bold text-green2-600">{inr(p.amount_paid)}</span>
                      <StatusPill status={p.is_verified ? "verified" : "pending"} />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
