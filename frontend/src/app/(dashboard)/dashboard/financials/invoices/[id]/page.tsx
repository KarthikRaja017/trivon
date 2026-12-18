"use client";

/** Invoice detail — itemised lines, payments, record payment,
 *  waive/cancel with reason, audit timeline, print-friendly. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Printer, Send } from "lucide-react";
import api from "../../../../../../lib/axios";
import { fmtDate, inr, inr2, titleCase } from "../../../../../../lib/format";
import { Button, Card, ErrorState, PageHeader } from "../../../../../../components/ui/primitives";
import {
  AuditTimeline, Breadcrumbs, ConfirmBar, Field, FormSection, StatusPill,
  type AuditEntry,
} from "../../../../../../components/ui/industrial";
import { Notice, errMsg, type Invoice, type Payment } from "../../../../../../components/financials/finUi";

interface InvoiceDetail extends Invoice {
  pg_name?: string | null; phone?: string | null; email?: string | null;
  payments: Payment[];
  charges: { id: string; charge_type: string; description: string;
    amount: number; charge_date: string }[];
}

export default function InvoiceDetailPage() {
  const params = useParams();
  const id = String(params?.id ?? "");
  const [inv, setInv] = useState<InvoiceDetail | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [closeAction, setCloseAction] = useState<"waive" | "cancel" | null>(null);
  const [reason, setReason] = useState("");
  const [pay, setPay] = useState({
    amount_paid: "", payment_method: "upi",
    payment_date: new Date().toISOString().slice(0, 10),
    transaction_reference: "",
  });

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const [invRes, auditRes] = await Promise.all([
        api.get(`/financials/invoices/${id}`),
        api.get("/audit", { params: { entity: "invoice", entity_id: id } })
          .catch(() => null),
      ]);
      const data = invRes.data?.data ?? null;
      setInv(data);
      if (data) setPay((p) => ({ ...p, amount_paid: String(data.balance || "") }));
      setAudit(auditRes?.data?.data?.items ?? []);
    } catch (e) {
      setError(errMsg(e, "Invoice not found or could not be loaded."));
    } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const act = async (fn: () => Promise<{ data?: { message?: string } }>,
                     fallback: string) => {
    setBusy(true); setActionError(null); setNotice(null);
    try {
      const res = await fn();
      setNotice(res.data?.message ?? fallback);
      setCloseAction(null); setReason("");
      await load();
    } catch (e) {
      setActionError(errMsg(e, fallback));
    } finally { setBusy(false); }
  };

  if (loading) {
    return <Card className="px-5 py-8"><div className="skeleton h-48 w-full" /></Card>;
  }
  if (error || !inv) {
    return (
      <div>
        <Breadcrumbs items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Financials", href: "/dashboard/financials" },
          { label: "Invoice" },
        ]} />
        <ErrorState message={error ?? "Invoice not found."} onRetry={load} />
      </div>
    );
  }

  const open = !["paid", "cancelled", "waived"].includes(inv.status);
  const lines: { label: string; detail?: string; amount: number }[] = [
    { label: "Rent", amount: inv.rent_amount },
    ...(inv.meal_amount ? [{ label: "Meal plan", amount: inv.meal_amount }] : []),
    ...(inv.charges.length
      ? inv.charges.map((c) => ({
          label: `${titleCase(c.charge_type)} — ${c.description}`,
          detail: fmtDate(c.charge_date), amount: c.amount,
        }))
      : inv.other_charges
        ? [{ label: "Other charges", amount: inv.other_charges }] : []),
    ...(inv.late_fee ? [{ label: "Late fee", amount: inv.late_fee }] : []),
    ...(inv.discount ? [{ label: "Discount", amount: -inv.discount }] : []),
  ];

  return (
    <div>
      <div className="print:hidden">
        <Breadcrumbs items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Financials", href: "/dashboard/financials" },
          { label: inv.invoice_number },
        ]} />
        <PageHeader
          eyebrow={`Invoice · ${inv.billing_label}`}
          title={inv.invoice_number}
          subtitle={`${inv.resident_name} · Room ${inv.room}${inv.bed_number ? ` · Bed ${inv.bed_number}` : ""} · Due ${fmtDate(inv.due_date)}`}
          illustration="billing"
          actions={
            <>
              <StatusPill status={inv.status} />
              {inv.stored_status === "draft" && (
                <Button variant="secondary" loading={busy}
                  onClick={() => act(
                    () => api.post(`/financials/invoices/${id}/send`),
                    "Invoice marked as sent.")}>
                  <Send size={15} aria-hidden /> Mark sent
                </Button>
              )}
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer size={15} aria-hidden /> Print invoice
              </Button>
            </>
          }
        />
        <Notice text={notice} tone="success" />
        <Notice text={actionError} tone="error" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="px-5 py-5 print:border-0 print:shadow-none">
            <div className="flex flex-wrap justify-between gap-3 border-b border-border pb-4">
              <div>
                <p className="font-display text-lg font-extrabold text-textPrimary">
                  {inv.pg_name ?? "Trivon PG"}
                </p>
                <p className="text-sm text-textSecondary">
                  Billed to {inv.resident_name} · Room {inv.room}
                  {inv.phone ? ` · ${inv.phone}` : ""}
                </p>
              </div>
              <div className="text-right text-sm text-textSecondary">
                <p><span className="font-semibold text-textPrimary">{inv.invoice_number}</span></p>
                <p>{inv.billing_label} · Due {fmtDate(inv.due_date)}</p>
                <p>Status: {titleCase(inv.status)}
                  {inv.days_overdue > 0 && inv.balance > 0
                    ? ` · ${inv.days_overdue} day(s) overdue (${inv.ageing_bucket})` : ""}</p>
              </div>
            </div>
            <table className="table mt-2">
              <thead><tr><th>Description</th><th className="text-right">Amount</th></tr></thead>
              <tbody>
                {lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.label}
                      {l.detail && (
                        <span className="block text-xs text-textSecondary">{l.detail}</span>)}
                    </td>
                    <td className="text-right">{inr2(l.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
              <div className="flex justify-between font-display text-base font-extrabold text-textPrimary">
                <span>Total</span><span>{inr2(inv.total_amount)}</span>
              </div>
              <div className="flex justify-between text-textSecondary">
                <span>Paid (verified)</span>
                <span className="font-semibold text-green2-600">{inr2(inv.amount_paid)}</span>
              </div>
              <div className="flex justify-between font-display text-base font-extrabold">
                <span className="text-textPrimary">Balance</span>
                <span className={inv.balance > 0 ? "text-rose2-600" : "text-green2-600"}>
                  {inr2(inv.balance)}
                </span>
              </div>
            </div>
            {inv.notes && (
              <p className="mt-3 whitespace-pre-line rounded-lg bg-muted px-3 py-2 text-[13px] text-textSecondary">
                {inv.notes}
              </p>
            )}
          </Card>

          <Card className="mt-5 px-5 py-4 print:hidden">
            <h3 className="font-display font-bold text-textPrimary">Payments against this invoice</h3>
            {inv.payments.length === 0 ? (
              <p className="py-6 text-center text-sm text-textSecondary">
                No payments recorded yet.
              </p>
            ) : (
              <div className="table-wrap mt-3 !border-0">
                <table className="table">
                  <thead><tr>
                    <th>Receipt</th><th>Date</th><th>Method</th>
                    <th>Reference</th><th>Amount</th><th>Status</th><th />
                  </tr></thead>
                  <tbody>
                    {inv.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="font-semibold text-primary-700">{p.receipt_number}</td>
                        <td>{fmtDate(p.payment_date)}</td>
                        <td>{titleCase(p.payment_method)}</td>
                        <td>{p.transaction_reference || "—"}</td>
                        <td className="font-semibold text-textPrimary">{inr(p.amount_paid)}</td>
                        <td><StatusPill status={p.is_verified ? "verified" : "pending"} /></td>
                        <td>
                          {!p.is_verified && (
                            <Button size="sm" variant="secondary" loading={busy}
                              onClick={() => act(
                                () => api.post(`/financials/payments/${p.id}/verify`),
                                "Payment verified.")}>
                              Verify
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <div className="print:hidden">
          {open && inv.balance > 0 && (
            <FormSection title="Record payment"
              description="Manual UPI / cash / bank payment. It is verified on entry and gets a receipt number.">
              <Field label="Amount (₹)" required
                hint={`Balance is ${inr(inv.balance)}. Partial payments are allowed.`}>
                <input className="input" type="number" min={0} step="0.01"
                  value={pay.amount_paid}
                  onChange={(e) => setPay({ ...pay, amount_paid: e.target.value })} />
              </Field>
              <Field label="Method" required>
                <select className="input" value={pay.payment_method}
                  onChange={(e) => setPay({ ...pay, payment_method: e.target.value })}>
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="cheque">Cheque</option>
                </select>
              </Field>
              <Field label="Payment date" required>
                <input className="input" type="date" value={pay.payment_date}
                  onChange={(e) => setPay({ ...pay, payment_date: e.target.value })} />
              </Field>
              <Field label="Reference (UPI / bank txn id)">
                <input className="input" placeholder="e.g. 412345678901"
                  value={pay.transaction_reference}
                  onChange={(e) => setPay({ ...pay, transaction_reference: e.target.value })} />
              </Field>
              <div className="sm:col-span-2">
                <Button loading={busy} disabled={!Number(pay.amount_paid)}
                  onClick={() => act(
                    () => api.post("/financials/payments", {
                      invoice_id: id,
                      amount_paid: Number(pay.amount_paid),
                      payment_method: pay.payment_method,
                      payment_date: pay.payment_date,
                      transaction_reference: pay.transaction_reference || undefined,
                    }),
                    "Payment recorded.")}>
                  Record payment
                </Button>
                <p className="mt-2 text-xs text-textSecondary">
                  Online collection is off — connect Razorpay to enable
                  payment links. Manual recording above is fully live.
                </p>
              </div>
            </FormSection>
          )}

          {open && (
            <Card className="mb-5 px-5 py-4">
              <h3 className="font-display font-bold text-textPrimary">Waive or cancel</h3>
              <p className="mt-0.5 text-sm text-textSecondary">
                Waiving forgives the balance; cancelling voids the invoice.
                Both need a reason and are audit-logged.
              </p>
              {closeAction ? (
                <div className="mt-3">
                  <Field label={`Reason to ${closeAction}`} required>
                    <input className="input" value={reason}
                      placeholder={closeAction === "waive"
                        ? "e.g. Goodwill — resident on medical leave"
                        : "e.g. Raised in error"}
                      onChange={(e) => setReason(e.target.value)} />
                  </Field>
                  <div className="mt-3">
                    <ConfirmBar
                      message={`${titleCase(closeAction)} invoice ${inv.invoice_number}?`}
                      confirmLabel={titleCase(closeAction)}
                      busy={busy}
                      onCancel={() => { setCloseAction(null); setReason(""); }}
                      onConfirm={() => {
                        if (!reason.trim()) {
                          setActionError("A reason is required.");
                          return;
                        }
                        void act(
                          () => api.post(`/financials/invoices/${id}/${closeAction}`,
                            { reason: reason.trim() }),
                          `Invoice ${closeAction}d.`);
                      }} />
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex gap-2">
                  <Button variant="secondary" size="sm"
                    onClick={() => setCloseAction("waive")}>Waive invoice</Button>
                  <Button variant="danger" size="sm"
                    onClick={() => setCloseAction("cancel")}>Cancel invoice</Button>
                </div>
              )}
            </Card>
          )}

          <Card className="px-5 py-4">
            <h3 className="mb-3 font-display font-bold text-textPrimary">Activity</h3>
            <AuditTimeline entries={audit} />
          </Card>

          <p className="mt-4 text-sm">
            <Link href="/dashboard/financials"
              className="font-semibold text-primary-700 hover:underline">
              ← Back to Financials
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
