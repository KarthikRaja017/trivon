"use client";

import React, { useEffect, useState, useCallback } from "react";
import Portal from "../ui/Portal";
import { Resident } from "../../types";
import api from "../../lib/axios";
import {
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Clock,
  FileText,
  CreditCard,
  TrendingDown,
  RefreshCw,
  Loader2,
  Receipt,
  Banknote,
} from "lucide-react";

interface ResidentPaymentTabProps {
  resident: Resident;
}

interface Invoice {
  id: string;
  invoice_number: string;
  billing_month: number;
  billing_year: number;
  rent_amount: number;
  meal_amount: number;
  other_charges: number;
  discount: number;
  late_fee: number;
  total_amount: number;
  due_date: string;
  status: "draft" | "sent" | "paid" | "partially_paid" | "overdue" | "cancelled";
  notes: string | null;
  created_at: string;
}

interface Payment {
  id: string;
  receipt_number: string;
  amount_paid: number;
  payment_date: string;
  payment_method: string;
  transaction_reference: string | null;
  notes: string | null;
  is_verified: boolean;
  invoice_id: string | null;
  created_at: string;
}

interface Deposit {
  id: string;
  amount: number;
  refund_amount: number | null;
  refund_date: string | null;
  deposit_type: string;
  status: string;
  notes: string | null;
}

interface Charge {
  id: string;
  charge_type: string;
  description: string;
  amount: number;
  charge_date: string;
  invoice_id: string | null;
}

interface LedgerSummary {
  total_paid: number;
  total_invoiced: number;
  pending_amount: number;
  deposit_held: number;
  total_refunded: number;
  deposit_balance: number;
}

interface LedgerData {
  invoices: Invoice[];
  payments: Payment[];
  charges: Charge[];
  deposits: Deposit[];
  summary: LedgerSummary;
}

const MONTHS = [
  "Jan","Feb","Mar","Apr","May","Jun",
  "Jul","Aug","Sep","Oct","Nov","Dec"
];

const fmt = (val: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(val);

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; label: string }> = {
    paid:           { bg: "bg-[#E6F7EC] text-[#16A34A] border border-[#16A34A]/20", label: "Paid" },
    partially_paid: { bg: "bg-blue-50 text-blue-600 border border-blue-200", label: "Partial" },
    overdue:        { bg: "bg-[#FFEDEF] text-[#DC2626] border border-[#DC2626]/20", label: "Overdue" },
    sent:           { bg: "bg-amber-50 text-amber-600 border border-amber-200", label: "Pending" },
    draft:          { bg: "bg-gray-100 text-gray-500 border border-gray-200", label: "Draft" },
    cancelled:      { bg: "bg-gray-100 text-gray-400 border border-gray-200", label: "Cancelled" },
  };
  const s = map[status] || { bg: "bg-gray-100 text-gray-500 border border-gray-200", label: status };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${s.bg}`}>
      {s.label}
    </span>
  );
}

function PaymentMethodBadge({ method }: { method: string }) {
  return (
    <span className="bg-inputBg border border-border text-textSecondary px-2 py-0.5 rounded text-[10px] font-semibold">
      {method.toUpperCase()}
    </span>
  );
}

export default function ResidentPaymentTab({ resident }: ResidentPaymentTabProps) {
  const { profile } = resident;

  const [ledger, setLedger] = useState<LedgerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<"invoices" | "payments" | "charges">("invoices");

  const fetchLedger = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/financials/analytics/resident-ledger/${profile.id}`);
      setLedger(res.data.data);
    } catch (err: any) {
      setError(err?.response?.data?.message || "Failed to load ledger data.");
    } finally {
      setLoading(false);
    }
  }, [profile.id]);

  useEffect(() => {
    fetchLedger();
  }, [fetchLedger]);

  // ---- Summaries from backend ----
  const totalPaid = ledger?.summary?.total_paid ?? 0;
  const pendingAmount = ledger?.summary?.pending_amount ?? 0;
  const depositBalance = ledger?.summary?.deposit_balance ?? Number(profile.security_deposit);
  const totalRefunded = ledger?.summary?.total_refunded ?? 0;
  const pendingInvoices = ledger
    ? ledger.invoices.filter((i) => ["sent", "overdue", "partially_paid"].includes(i.status))
    : [];

  // Next due date derived from rent_due_date day + current or next month
  const today = new Date();
  const dueDay = profile.rent_due_date ?? 5;
  let nextDue = new Date(today.getFullYear(), today.getMonth(), dueDay);
  if (nextDue <= today) nextDue = new Date(today.getFullYear(), today.getMonth() + 1, dueDay);
  const nextDueStr = nextDue.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const isDueSoon = (nextDue.getTime() - today.getTime()) / (1000 * 60 * 60 * 24) <= 5;

  return (
    <div className="space-y-5 text-left relative">

      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-base font-bold text-textPrimary">Rent & Financial Ledger</h3>
          <p className="text-xs text-textSecondary">
            Complete history — invoices, payments, charges & deposit balance.
          </p>
        </div>
        <button
          onClick={fetchLedger}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-textSecondary border border-border rounded-xl hover:bg-hoverBg transition-colors disabled:opacity-50 outline-none"
        >
          {loading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
          Refresh
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Total Collected */}
        <div className="bg-white p-4 rounded-2xl border border-border shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 bg-[#E6F7EC] rounded-lg flex items-center justify-center">
              <CheckCircle2 size={14} className="text-[#16A34A]" />
            </div>
            <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Total Collected</span>
          </div>
          <p className="text-xl font-black text-[#16A34A] tracking-tight">{fmt(totalPaid)}</p>
          <p className="text-[10px] text-textMuted mt-0.5">{ledger?.payments.length ?? 0} payment{ledger?.payments.length !== 1 ? "s" : ""}</p>
        </div>

        {/* Pending / Dues */}
        <div className="bg-white p-4 rounded-2xl border border-border shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 bg-[#FFF6E0] rounded-lg flex items-center justify-center">
              <AlertCircle size={14} className="text-[#D97706]" />
            </div>
            <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Pending Dues</span>
          </div>
          <p className={`text-xl font-black tracking-tight ${pendingAmount > 0 ? "text-[#DC2626]" : "text-textPrimary"}`}>
            {fmt(pendingAmount)}
          </p>
          <p className="text-[10px] text-textMuted mt-0.5">{pendingInvoices.length} unpaid invoice{pendingInvoices.length !== 1 ? "s" : ""}</p>
        </div>

        {/* Deposit Balance */}
        <div className="bg-white p-4 rounded-2xl border border-border shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-7 h-7 bg-[#FFF3E8] rounded-lg flex items-center justify-center">
              <IndianRupee size={14} className="text-[#FF6B00]" />
            </div>
            <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Deposit Held</span>
          </div>
          <p className="text-xl font-black text-[#FF6B00] tracking-tight">{fmt(depositBalance)}</p>
          {totalRefunded > 0 && (
            <p className="text-[10px] text-textMuted mt-0.5 flex items-center gap-1">
              <TrendingDown size={10} /> {fmt(totalRefunded)} refunded
            </p>
          )}
        </div>

        {/* Next Due Date */}
        <div className="bg-white p-4 rounded-2xl border border-border shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isDueSoon ? "bg-[#FFEDEF]" : "bg-[#FFF6E0]"}`}>
              <Clock size={14} className={isDueSoon ? "text-[#DC2626]" : "text-[#D97706]"} />
            </div>
            <span className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Next Due</span>
          </div>
          <p className={`text-base font-black tracking-tight ${isDueSoon ? "text-[#DC2626]" : "text-amber-500"}`}>
            {nextDueStr}
          </p>
          <p className="text-[10px] text-textMuted mt-0.5">Day {dueDay} of each month</p>
        </div>
      </div>

      {/* Loading / Error state */}
      {loading && (
        <div className="flex items-center justify-center py-12 text-textMuted gap-2">
          <Loader2 size={20} className="animate-spin" />
          <span className="text-sm font-semibold">Loading ledger...</span>
        </div>
      )}

      {!loading && error && (
        <div className="bg-[#FFEDEF] border border-[#DC2626]/20 text-[#DC2626] rounded-2xl p-4 text-sm font-semibold text-center">
          {error}
        </div>
      )}

      {!loading && !error && ledger && (
        <>
          {/* Section Tabs */}
          <div className="flex gap-2 border-b border-border">
            {(["invoices", "payments", "charges"] as const).map((tab) => {
              const counts = {
                invoices: ledger.invoices.length,
                payments: ledger.payments.length,
                charges: ledger.charges.length,
              };
              const icons = {
                invoices: FileText,
                payments: CreditCard,
                charges: Banknote,
              };
              const Icon = icons[tab];
              return (
                <button
                  key={tab}
                  onClick={() => setActiveSection(tab)}
                  className={`flex items-center gap-1.5 px-3 py-2.5 text-[11px] font-bold uppercase tracking-wider border-b-2 transition-colors outline-none -mb-px ${
                    activeSection === tab
                      ? "border-[#FF6B00] text-[#FF6B00]"
                      : "border-transparent text-textMuted hover:text-textPrimary"
                  }`}
                >
                  <Icon size={12} />
                  {tab} <span className="bg-border text-textMuted rounded px-1 text-[9px] font-bold">{counts[tab]}</span>
                </button>
              );
            })}
          </div>

          {/* INVOICES TABLE */}
          {activeSection === "invoices" && (
            <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-sm">
              {ledger.invoices.length === 0 ? (
                <div className="py-12 text-center text-sm text-textMuted font-semibold">
                  <FileText size={32} className="mx-auto mb-3 opacity-30" />
                  No invoices generated yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#FFFDFB] border-b border-border text-textSecondary text-[10px] font-bold uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4 text-left">Invoice No</th>
                        <th className="py-3.5 px-4 text-left">Billing Period</th>
                        <th className="py-3.5 px-4 text-right">Rent</th>
                        <th className="py-3.5 px-4 text-right">Meal</th>
                        <th className="py-3.5 px-4 text-right">Total</th>
                        <th className="py-3.5 px-4 text-left">Due Date</th>
                        <th className="py-3.5 px-4 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-textPrimary text-xs font-semibold">
                      {ledger.invoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-hoverBg transition-colors">
                          <td className="py-3.5 px-4 font-mono text-[11px] text-textSecondary">{inv.invoice_number}</td>
                          <td className="py-3.5 px-4">{MONTHS[(inv.billing_month ?? 1) - 1]} {inv.billing_year}</td>
                          <td className="py-3.5 px-4 text-right">{fmt(Number(inv.rent_amount))}</td>
                          <td className="py-3.5 px-4 text-right text-textSecondary">{fmt(Number(inv.meal_amount))}</td>
                          <td className="py-3.5 px-4 text-right font-bold text-textPrimary">{fmt(Number(inv.total_amount))}</td>
                          <td className="py-3.5 px-4 text-textSecondary">
                            {new Date(inv.due_date).toLocaleDateString("en-IN", {
                              day: "numeric", month: "short", year: "numeric",
                            })}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <StatusBadge status={inv.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PAYMENTS TABLE */}
          {activeSection === "payments" && (
            <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-sm">
              {ledger.payments.length === 0 ? (
                <div className="py-12 text-center text-sm text-textMuted font-semibold">
                  <Receipt size={32} className="mx-auto mb-3 opacity-30" />
                  No payment transactions recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#FFFDFB] border-b border-border text-textSecondary text-[10px] font-bold uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4 text-left">Receipt No</th>
                        <th className="py-3.5 px-4 text-right">Amount Paid</th>
                        <th className="py-3.5 px-4 text-left">Method</th>
                        <th className="py-3.5 px-4 text-left">Reference</th>
                        <th className="py-3.5 px-4 text-left">Payment Date</th>
                        <th className="py-3.5 px-4 text-center">Verified</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-textPrimary text-xs font-semibold">
                      {ledger.payments.map((pay) => (
                        <tr key={pay.id} className="hover:bg-hoverBg transition-colors">
                          <td className="py-3.5 px-4 font-mono text-[11px] text-textSecondary">{pay.receipt_number}</td>
                          <td className="py-3.5 px-4 text-right font-bold text-[#16A34A]">{fmt(Number(pay.amount_paid))}</td>
                          <td className="py-3.5 px-4">
                            <PaymentMethodBadge method={pay.payment_method} />
                          </td>
                          <td className="py-3.5 px-4 text-textSecondary font-mono text-[10px]">
                            {pay.transaction_reference || "—"}
                          </td>
                          <td className="py-3.5 px-4 text-textSecondary">
                            {new Date(pay.payment_date).toLocaleDateString("en-IN", {
                              day: "numeric", month: "short", year: "numeric",
                            })}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {pay.is_verified ? (
                              <span className="bg-[#E6F7EC] text-[#16A34A] border border-[#16A34A]/20 px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                                Verified ✓
                              </span>
                            ) : (
                              <span className="bg-amber-50 text-amber-600 border border-amber-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                                Pending
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* CHARGES TABLE */}
          {activeSection === "charges" && (
            <div className="bg-white rounded-2xl border border-border overflow-hidden shadow-sm">
              {ledger.charges.length === 0 ? (
                <div className="py-12 text-center text-sm text-textMuted font-semibold">
                  <Banknote size={32} className="mx-auto mb-3 opacity-30" />
                  No additional charges added yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#FFFDFB] border-b border-border text-textSecondary text-[10px] font-bold uppercase tracking-wider">
                      <tr>
                        <th className="py-3.5 px-4 text-left">Charge Type</th>
                        <th className="py-3.5 px-4 text-left">Description</th>
                        <th className="py-3.5 px-4 text-right">Amount</th>
                        <th className="py-3.5 px-4 text-left">Date</th>
                        <th className="py-3.5 px-4 text-center">Invoiced</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-textPrimary text-xs font-semibold">
                      {ledger.charges.map((c) => (
                        <tr key={c.id} className="hover:bg-hoverBg transition-colors">
                          <td className="py-3.5 px-4 capitalize">{c.charge_type.replace(/_/g, " ")}</td>
                          <td className="py-3.5 px-4 text-textSecondary">{c.description}</td>
                          <td className="py-3.5 px-4 text-right font-bold">{fmt(Number(c.amount))}</td>
                          <td className="py-3.5 px-4 text-textSecondary">
                            {new Date(c.charge_date).toLocaleDateString("en-IN", {
                              day: "numeric", month: "short", year: "numeric",
                            })}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            {c.invoice_id ? (
                              <span className="bg-[#E6F7EC] text-[#16A34A] border border-[#16A34A]/20 px-2 py-0.5 rounded-full text-[10px] font-bold">Yes</span>
                            ) : (
                              <span className="bg-amber-50 text-amber-600 border border-amber-200 px-2 py-0.5 rounded-full text-[10px] font-bold">Pending</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Deposit Timeline (if any refunds exist) */}
          {ledger.deposits.length > 0 && (
            <div className="bg-white rounded-2xl border border-border shadow-sm p-5">
              <h4 className="text-xs font-bold text-textSecondary uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <IndianRupee size={12} /> Security Deposit History
              </h4>
              <div className="space-y-2">
                {ledger.deposits.map((dep) => (
                  <div key={dep.id} className="flex items-center justify-between text-xs border border-border/60 rounded-xl px-4 py-3">
                    <div>
                      <p className="font-bold text-textPrimary capitalize">{dep.deposit_type.replace(/_/g, " ")}</p>
                      {dep.notes && <p className="text-textMuted text-[10px] mt-0.5">{dep.notes}</p>}
                    </div>
                    <div className="text-right">
                      <p className="font-black text-[#FF6B00]">{fmt(Number(dep.amount))}</p>
                      {dep.refund_amount && (
                        <p className="text-[10px] text-[#DC2626] font-bold mt-0.5">
                          Refunded: {fmt(Number(dep.refund_amount))}
                          {dep.refund_date && ` on ${new Date(dep.refund_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}`}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
