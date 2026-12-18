'use client';

import React, { useState } from 'react';
import {
  IndianRupee,
  TrendingUp,
  TrendingDown,
  FileText,
  Coins,
  ShieldCheck,
  Receipt,
  Plus,
  Sparkles,
  ChevronRight,
  BarChart3,
  Settings,
  Split,
  Building,
} from 'lucide-react';

import { useInvoices } from '../../../../hooks/financials/useInvoices';
import { usePayments } from '../../../../hooks/financials/usePayments';
import { useExpenses } from '../../../../hooks/financials/useExpenses';
import { useDeposits } from '../../../../hooks/financials/useDeposits';
import { useFinancialAnalytics } from '../../../../hooks/financials/useFinancialAnalytics';

import InvoiceTable from '../../../../components/financials/InvoiceTable';
import PaymentTable from '../../../../components/financials/PaymentTable';
import ExpenseTable from '../../../../components/financials/ExpenseTable';
import DepositTable from '../../../../components/financials/DepositTable';
import RevenueExpenseChart from '../../../../components/financials/RevenueExpenseChart';
import CollectionDonutChart from '../../../../components/financials/CollectionDonutChart';
import GenerateInvoicesModal from '../../../../components/financials/GenerateInvoicesModal';
import RecordPaymentModal from '../../../../components/financials/RecordPaymentModal';
import AddExpenseModal from '../../../../components/financials/AddExpenseModal';
import ViewInvoiceModal from '../../../../components/financials/ViewInvoiceModal';
import RefundDepositModal from '../../../../components/financials/RefundDepositModal';
import InvoiceStatusBadge from '../../../../components/financials/InvoiceStatusBadge';
import FinancialSettingsPanel from '../../../../components/financials/FinancialSettingsPanel';
import SplitRoomBillModal from '../../../../components/financials/SplitRoomBillModal';

import {
  RentInvoice,
  RentPayment,
  ExpenseRecord,
  SecurityDeposit,
} from '../../../../types/financials';
import { useAuthStore } from '../../../../store/authStore';
import { useResidentById } from '../../../../hooks/residents/useResidentById';
import api from '../../../../lib/axios';
import LoadingSpinner from '../../../../components/ui/LoadingSpinner';

// Local currency formatter to avoid import issues
const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);

// ------- Sub Components -------

function SummaryCard({
  label,
  value,
  sub,
  icon: Icon,
  iconBg,
  iconColor,
  trend,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  iconBg: string;
  iconColor: string;
  trend?: { value: number; up: boolean };
}) {
  return (
    <div className="bg-white rounded-2xl border border-border/80 shadow-sm p-5 flex items-start gap-4 select-none">
      <div
        className="w-11 h-11 flex items-center justify-center rounded-xl shrink-0"
        style={{ backgroundColor: iconBg }}>
        <Icon size={20} style={{ color: iconColor }} className="stroke-[2.3]" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-extrabold text-textMuted uppercase tracking-widest leading-none mb-1.5">
          {label}
        </p>
        <p className="text-2xl font-black text-textPrimary tracking-tight leading-none">
          {value}
        </p>
        {sub && (
          <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-1">
            {sub}
          </p>
        )}
        {trend && (
          <div
            className={`flex items-center gap-1 mt-1.5 text-[10px] font-extrabold uppercase tracking-wider ${
              trend.up ? 'text-success' : 'text-danger'
            }`}>
            {trend.up ? (
              <TrendingUp size={10} className="stroke-[3]" />
            ) : (
              <TrendingDown size={10} className="stroke-[3]" />
            )}
            {trend.value}% vs last month
          </div>
        )}
      </div>
    </div>
  );
}

// ------- Tab Navigation -------
type ActiveTab =
  | 'overview'
  | 'invoices'
  | 'payments'
  | 'expenses'
  | 'deposits'
  | 'settings';

export default function FinancialsPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [viewInvoiceId, setViewInvoiceId] = useState<string | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<RentInvoice | null>(
    null,
  );
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [selectedDeposit, setSelectedDeposit] =
    useState<SecurityDeposit | null>(null);
  const [showSplitModal, setShowSplitModal] = useState(false);

  const [invoiceFilters, setInvoiceFilters] = useState<{
    month?: number;
    year?: number;
    status?: string;
    search?: string;
  }>({
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    status: 'all',
    search: '',
  });

  const {
    invoices,
    loading: invLoading,
    generateBulk,
    cancelInvoice,
    sendInvoice,
    refresh: refreshInvoices,
  } = useInvoices(invoiceFilters);
  const {
    payments,
    loading: payLoading,
    recordPayment,
    refresh: refreshPayments,
  } = usePayments();
  const { expenses, loading: expLoading, addExpense } = useExpenses();
  const { deposits, loading: depLoading, refundDeposit } = useDeposits();

  const {
    summary,
    trend,
    refresh: refreshAnalytics,
  } = useFinancialAnalytics(invoiceFilters.month, invoiceFilters.year);

  // Resident settings & hooks
  const { user } = useAuthStore();
  const isResident = user?.role === 'resident';

  const { data: residentData, isLoading: isResidentLoading } = useResidentById(
    isResident ? user?.id || '' : '',
  );
  const profileId = residentData?.profile?.id || '';

  const {
    invoices: residentInvoices,
    loading: resInvLoading,
    refresh: refreshResInvoices,
  } = useInvoices(
    isResident && profileId ? { resident_id: profileId } : undefined,
  );
  const {
    payments: residentPayments,
    loading: resPayLoading,
    recordPayment: recordResPayment,
    refresh: refreshResPayments,
  } = usePayments(
    isResident && profileId ? { resident_id: profileId } : undefined,
  );

  const downloadInvoicePDF = async (
    invoiceId: string,
    invoiceNumber: string,
  ) => {
    try {
      const response = await api.get(`/financials/invoices/${invoiceId}/pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'text/html' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Invoice_${invoiceNumber}.html`;
      link.click();
    } catch (err) {
      console.error('Failed to download PDF invoice', err);
      alert('Failed to download invoice.');
    }
  };

  const tabs: { key: ActiveTab; label: string; icon: React.ElementType }[] = [
    { key: 'overview', label: 'Overview', icon: BarChart3 },
    { key: 'invoices', label: 'Invoices', icon: FileText },
    { key: 'payments', label: 'Payments', icon: Coins },
    { key: 'expenses', label: 'Expenses', icon: Receipt },
    { key: 'deposits', label: 'Deposits', icon: ShieldCheck },
    { key: 'settings', label: 'Settings', icon: Settings },
  ];

  const handleGenerateInvoices = (
    month: number,
    year: number,
    dueDate: string,
    includeMeals: boolean,
    lateFee: number,
  ): any => {
    return generateBulk(month, year, dueDate, includeMeals, lateFee);
  };

  if (isResident) {
    const unpaidRes = residentInvoices.filter(
      (inv) => inv.status === 'unpaid' || inv.status === 'partially_paid',
    );
    const totalResDues = unpaidRes.reduce(
      (acc, inv) => acc + inv.total_amount,
      0,
    );

    return (
      <div className="space-y-6 select-none pb-8 text-left">
        {/* Page Header */}
        <div>
          <h1 className="text-2xl font-black text-textPrimary tracking-tight flex items-center gap-2">
            <IndianRupee size={22} className="text-primary stroke-[2.5]" />
            My Financials
          </h1>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
            Personal Rent Ledger, Bills & Payment Records
          </p>
        </div>

        <div className="flex gap-3 p-4 bg-orange-50 border border-orange-200 rounded-2xl text-orange-900">
          <p className="text-xs font-semibold leading-relaxed">
            Online payment is not live yet — connect Razorpay to enable in-app
            payment. Until then, pay your PG by UPI/cash and record the payment
            here so your ledger stays up to date. WhatsApp reminders turn on
            once WhatsApp Business is connected.
          </p>
        </div>

        {/* Rent Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
                Pending Balance Dues
              </span>
              <span className="block text-2xl font-black text-textPrimary leading-none mt-1">
                ₹{totalResDues.toLocaleString('en-IN')}.00
              </span>
              <span className="block text-[9px] text-textSecondary font-semibold">
                {unpaidRes.length > 0
                  ? `${unpaidRes.length} pending bill(s) active`
                  : 'All dues cleared!'}
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#FFF8ED] text-[#FFB800] flex items-center justify-center shrink-0 border border-[#FFB800]/5">
              <IndianRupee size={18} className="stroke-[2.5]" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
                Monthly Room Rent
              </span>
              <span className="block text-2xl font-black text-primary leading-none mt-1">
                ₹
                {(residentData?.profile?.monthly_rent || 0).toLocaleString(
                  'en-IN',
                )}
                .00
              </span>
              <span className="block text-[9px] text-textSecondary font-semibold">
                Due on the {residentData?.profile?.rent_due_date || 5}th of
                every month
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#EEF3FF] text-primary flex items-center justify-center shrink-0 border border-primary/5">
              <Building size={18} className="stroke-[2.5]" />
            </div>
          </div>

          <div className="bg-white p-5 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] flex items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="block text-[10px] text-textMuted font-bold uppercase tracking-widest leading-none">
                Security Deposit Held
              </span>
              <span className="block text-2xl font-black text-[#34C759] leading-none mt-1">
                ₹
                {(residentData?.profile?.security_deposit || 0).toLocaleString(
                  'en-IN',
                )}
                .00
              </span>
              <span className="block text-[9px] text-textSecondary font-semibold">
                Fully refundable upon check-out
              </span>
            </div>
            <div className="w-11 h-11 rounded-2xl bg-[#EDFDF3] text-[#34C759] flex items-center justify-center shrink-0 border border-[#34C759]/5">
              <ShieldCheck size={18} className="stroke-[2.5]" />
            </div>
          </div>
        </div>

        {/* Ledger and Payments tab contents */}
        <div className="bg-white rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] p-6 space-y-6">
          {/* Personal Invoices section */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider">
                  My Invoices & Bills
                </h3>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                  Detailed list of generated monthly statements
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border/60">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/60 text-[9px] font-extrabold uppercase tracking-widest text-textSecondary bg-[#F8F9FC]">
                    <th className="py-3 px-4">Invoice No</th>
                    <th className="py-3 px-4">Billing Month</th>
                    <th className="py-3 px-4">Rent</th>
                    <th className="py-3 px-4">Food</th>
                    <th className="py-3 px-4">Other Chgs</th>
                    <th className="py-3 px-4">Total</th>
                    <th className="py-3 px-4">Due Date</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/45 text-xs font-semibold text-textPrimary">
                  {resInvLoading ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-textMuted uppercase tracking-wider font-bold">
                        Loading bills...
                      </td>
                    </tr>
                  ) : residentInvoices.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-textMuted uppercase tracking-wider font-bold">
                        No invoices generated yet.
                      </td>
                    </tr>
                  ) : (
                    residentInvoices.map((inv) => (
                      <tr
                        key={inv.id}
                        className="hover:bg-[#F8F9FC]/40 transition-colors">
                        <td className="py-3 px-4 font-bold text-primary">
                          {inv.invoice_number}
                        </td>
                        <td className="py-3 px-4 text-textSecondary">
                          {
                            [
                              'Jan',
                              'Feb',
                              'Mar',
                              'Apr',
                              'May',
                              'Jun',
                              'Jul',
                              'Aug',
                              'Sep',
                              'Oct',
                              'Nov',
                              'Dec',
                            ][inv.billing_month - 1]
                          }{' '}
                          {inv.billing_year}
                        </td>
                        <td className="py-3 px-4 text-textSecondary">
                          ₹{inv.rent_amount}
                        </td>
                        <td className="py-3 px-4 text-textSecondary">
                          ₹{inv.meal_amount}
                        </td>
                        <td className="py-3 px-4 text-textSecondary">
                          ₹{inv.other_charges}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-textPrimary">
                          ₹{inv.total_amount}
                        </td>
                        <td className="py-3 px-4 text-textSecondary">
                          {new Date(inv.due_date).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-4">
                          <InvoiceStatusBadge status={inv.status} />
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            onClick={() =>
                              downloadInvoicePDF(inv.id, inv.invoice_number)
                            }
                            className="px-2.5 py-1.5 border border-border hover:bg-hoverBg text-textSecondary rounded-lg font-bold text-[10px] uppercase tracking-wider transition-colors outline-none">
                            PDF
                          </button>
                          {(inv.status === 'unpaid' ||
                            inv.status === 'partially_paid') && (
                            <button
                              onClick={() => {
                                setSelectedInvoice(inv);
                                setShowPaymentModal(true);
                              }}
                              className="px-3 py-1.5 bg-success hover:bg-success/90 text-white rounded-lg font-bold text-[10px] uppercase tracking-wider transition-colors outline-none">
                              Record Payment
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Personal Payments log history */}
          <div className="pt-4">
            <div>
              <h3 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider">
                My Payment History
              </h3>
              <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                Past recorded payments and their audit verification status
              </p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border/60 mt-4">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border/60 text-[9px] font-extrabold uppercase tracking-widest text-textSecondary bg-[#F8F9FC]">
                    <th className="py-3 px-4">Receipt No</th>
                    <th className="py-3 px-4">Invoice No</th>
                    <th className="py-3 px-4">Amount Paid</th>
                    <th className="py-3 px-4">Payment Date</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">UTR Reference</th>
                    <th className="py-3 px-4 text-right">
                      Verification Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/45 text-xs font-semibold text-textPrimary">
                  {resPayLoading ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-8 text-center text-textMuted uppercase tracking-wider font-bold">
                        Loading payment logs...
                      </td>
                    </tr>
                  ) : residentPayments.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-8 text-center text-textMuted uppercase tracking-wider font-bold">
                        No payments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    residentPayments.map((pay) => (
                      <tr
                        key={pay.id}
                        className="hover:bg-[#F8F9FC]/40 transition-colors">
                        <td className="py-3 px-4 font-bold text-textSecondary">
                          {pay.receipt_number}
                        </td>
                        <td className="py-3 px-4 text-primary font-bold">
                          {pay.invoice_number}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-textPrimary">
                          ₹{pay.amount_paid}
                        </td>
                        <td className="py-3 px-4 text-textSecondary">
                          {new Date(pay.payment_date).toLocaleDateString(
                            'en-IN',
                            { day: '2-digit', month: 'short', year: 'numeric' },
                          )}
                        </td>
                        <td className="py-3 px-4 text-textSecondary uppercase">
                          {pay.payment_method}
                        </td>
                        <td className="py-3 px-4 text-textSecondary font-mono">
                          {pay.transaction_reference || '—'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          {pay.is_verified ? (
                            <span className="inline-block bg-[#EDFDF3] text-[#34C759] text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full border border-[#34C759]/10">
                              Verified
                            </span>
                          ) : (
                            <span className="inline-block bg-[#FFF8ED] text-[#FFB800] text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-1 rounded-full border border-[#FFB800]/10 animate-pulse">
                              Pending verification
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Payment modal uploader */}
        <RecordPaymentModal
          isOpen={showPaymentModal}
          onClose={() => {
            setShowPaymentModal(false);
            setSelectedInvoice(null);
          }}
          invoice={selectedInvoice}
          onRecord={async (
            invoiceId,
            amount,
            method,
            reference,
            notes,
            screenshotUrl,
          ) => {
            await recordResPayment({
              invoice_id: invoiceId,
              amount_paid: amount,
              payment_method: method as RentPayment['payment_method'],
              transaction_reference: reference || undefined,
              receipt_screenshot: screenshotUrl || undefined,
              payment_date: new Date().toISOString().split('T')[0],
              notes: notes || undefined,
            });
            refreshResInvoices();
            refreshResPayments();
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6 select-none pb-8">
      {/* ── Page Header ─────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-textPrimary tracking-tight flex items-center gap-2">
            <IndianRupee size={22} className="text-primary stroke-[2.5]" />
            Financials
          </h1>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-1">
            Billing, Payments, Expenses &amp; Deposits —{" "}
            {new Date(invoiceFilters.year!, invoiceFilters.month! - 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setShowGenerateModal(true)}
            className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors shadow-sm">
            <Sparkles size={14} />
            Generate Invoices
          </button>
          <button
            onClick={() => setShowSplitModal(true)}
            className="flex items-center gap-2 bg-[#EEF3FF] border border-[#4F7CFF]/20 hover:bg-[#EEF3FF]/80 text-[#4F7CFF] px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors">
            <Split size={14} />
            Split Room Bill
          </button>
          <button
            onClick={() => setShowExpenseModal(true)}
            className="flex items-center gap-2 bg-white border border-border hover:bg-hoverBg text-textSecondary px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors">
            <Plus size={14} />
            Add Expense
          </button>
        </div>
      </div>

      {/* ── Summary KPI Cards ────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Total Collected"
          value={fmt(summary.total_revenue)}
          sub={`${summary.paid_count} invoices paid`}
          icon={TrendingUp}
          iconBg="#EDFDF3"
          iconColor="#34C759"
        />
        <SummaryCard
          label="Pending Dues"
          value={fmt(summary.pending_amount)}
          sub={`${summary.pending_count} invoices pending`}
          icon={IndianRupee}
          iconBg="#FFF8ED"
          iconColor="#FFB800"
        />
        <SummaryCard
          label="Overdue Amount"
          value={fmt(summary.overdue_amount)}
          sub={`${summary.overdue_count} invoices overdue`}
          icon={TrendingDown}
          iconBg="#FFF1F0"
          iconColor="#FF3B30"
        />
        <SummaryCard
          label="Total Expenses"
          value={fmt(summary.total_expenses)}
          sub={`Net profit: ${fmt(summary.net_profit)}`}
          icon={Receipt}
          iconBg="#EEF3FF"
          iconColor="#4F7CFF"
        />
      </div>

      {/* ── Tab Navigation Bar ──────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-border/80 shadow-sm overflow-hidden">
        <div className="flex overflow-x-auto border-b border-border/60">
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex items-center gap-2 px-5 py-4 text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-all outline-none relative ${
                  isActive
                    ? 'text-primary'
                    : 'text-textMuted hover:text-textSecondary hover:bg-hoverBg/30'
                }`}>
                <TabIcon
                  size={14}
                  className={isActive ? 'text-primary' : 'text-textMuted'}
                />
                {tab.label}
                {isActive && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-primary rounded-t-full" />
                )}
              </button>
            );
          })}
        </div>

        <div className="p-5">
          {/* ── OVERVIEW TAB ── */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2">
                  <RevenueExpenseChart data={trend} />
                </div>
                <div>
                  <CollectionDonutChart
                    collected={summary.total_revenue}
                    pending={summary.pending_amount}
                    overdue={summary.overdue_amount}
                  />
                </div>
              </div>

              {/* Quick Invoice Preview */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-extrabold text-textPrimary uppercase tracking-wider">
                    Latest Invoices
                  </h3>
                  <button
                    onClick={() => setActiveTab('invoices')}
                    className="flex items-center gap-1 text-xs font-bold text-primary hover:text-primary/80 transition-colors">
                    View All <ChevronRight size={14} />
                  </button>
                </div>
                <div className="space-y-2">
                  {invoices.slice(0, 5).map((inv) => (
                    <div
                      key={inv.id}
                      className="flex items-center justify-between py-3 px-4 bg-hoverBg/30 rounded-xl border border-border/40 text-xs">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center font-bold text-[11px]">
                          {(inv.resident_name || 'R')
                            .substring(0, 2)
                            .toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-textPrimary">
                            {inv.resident_name}
                          </p>
                          <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
                            Room {inv.room} · {inv.invoice_number}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold font-mono text-textPrimary">
                          {fmt(inv.total_amount)}
                        </span>
                        <InvoiceStatusBadge status={inv.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── INVOICES TAB ── */}
          {activeTab === 'invoices' && (
            <div className="space-y-4">
              {/* Filters */}
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  placeholder="Search invoice, resident..."
                  value={invoiceFilters.search || ''}
                  onChange={(e) =>
                    setInvoiceFilters((f) => ({ ...f, search: e.target.value }))
                  }
                  className="bg-[#F8F9FC] border border-border/80 px-3.5 py-2 rounded-xl text-xs font-semibold text-textPrimary outline-none focus:border-primary transition-colors min-w-[200px]"
                />
                <select
                  value={invoiceFilters.status || 'all'}
                  onChange={(e) =>
                    setInvoiceFilters((f) => ({ ...f, status: e.target.value }))
                  }
                  className="bg-[#F8F9FC] border border-border/80 px-3.5 py-2 rounded-xl text-xs font-bold text-textSecondary uppercase tracking-wider outline-none focus:border-primary transition-colors">
                  <option value="all">All Status</option>
                  <option value="draft">Draft</option>
                  <option value="sent">Sent</option>
                  <option value="paid">Paid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="overdue">Overdue</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                <select
                  value={invoiceFilters.month || 5}
                  onChange={(e) =>
                    setInvoiceFilters((f) => ({
                      ...f,
                      month: Number(e.target.value),
                    }))
                  }
                  className="bg-[#F8F9FC] border border-border/80 px-3.5 py-2 rounded-xl text-xs font-bold text-textSecondary uppercase tracking-wider outline-none focus:border-primary transition-colors">
                  {[
                    'Jan',
                    'Feb',
                    'Mar',
                    'Apr',
                    'May',
                    'Jun',
                    'Jul',
                    'Aug',
                    'Sep',
                    'Oct',
                    'Nov',
                    'Dec',
                  ].map((m, i) => (
                    <option key={i + 1} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <InvoiceTable
                invoices={invoices}
                loading={invLoading}
                onView={(id) => {
                  setViewInvoiceId(id);
                  setShowViewModal(true);
                }}
                onSend={sendInvoice}
                onCancel={cancelInvoice}
                onRecordPayment={(inv) => {
                  setSelectedInvoice(inv);
                  setShowPaymentModal(true);
                }}
                userRole="owner"
              />
            </div>
          )}

          {/* ── PAYMENTS TAB ── */}
          {activeTab === 'payments' && (
            <PaymentTable payments={payments} loading={payLoading} />
          )}

          {/* ── EXPENSES TAB ── */}
          {activeTab === 'expenses' && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  onClick={() => setShowExpenseModal(true)}
                  className="flex items-center gap-2 bg-danger/10 hover:bg-danger/20 text-danger px-4 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-colors">
                  <Plus size={14} />
                  Add Expense
                </button>
              </div>
              <ExpenseTable
                expenses={expenses}
                loading={expLoading}
                userRole="owner"
              />
            </div>
          )}

          {/* ── DEPOSITS TAB ── */}
          {activeTab === 'deposits' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 select-none">
                <SummaryCard
                  label="Total Deposits Held"
                  value={fmt(
                    deposits.reduce(
                      (sum, d) =>
                        sum + (Number(d.amount) - Number(d.refund_amount)),
                      0,
                    ),
                  )}
                  sub={`Gross Received: ${fmt(deposits.reduce((sum, d) => sum + Number(d.amount), 0))}`}
                  icon={ShieldCheck}
                  iconBg="#EEF3FF"
                  iconColor="#4F7CFF"
                />
                <SummaryCard
                  label="Total Refunds Issued"
                  value={fmt(
                    deposits.reduce(
                      (sum, d) => sum + Number(d.refund_amount),
                      0,
                    ),
                  )}
                  sub={`Out of ${deposits.filter((d) => Number(d.refund_amount) > 0).length} refunded accounts`}
                  icon={Coins}
                  iconBg="#EDFDF3"
                  iconColor="#34C759"
                />
              </div>

              <DepositTable
                deposits={deposits}
                loading={depLoading}
                onRefundClick={(dep) => {
                  setSelectedDeposit(dep);
                  setShowRefundModal(true);
                }}
                userRole="owner"
              />
            </div>
          )}

          {/* ── SETTINGS TAB ── */}
          {activeTab === 'settings' && <FinancialSettingsPanel />}
        </div>
      </div>

      {/* ── Modals ─────────────────────────────────────────── */}
      <GenerateInvoicesModal
        isOpen={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        onGenerate={handleGenerateInvoices}
      />
      <RecordPaymentModal
        isOpen={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setSelectedInvoice(null);
        }}
        invoice={selectedInvoice}
        onRecord={async (
          invoiceId,
          amount,
          method,
          reference,
          notes,
          screenshotUrl,
        ) => {
          await recordPayment({
            invoice_id: invoiceId,
            amount_paid: amount,
            payment_method: method as RentPayment['payment_method'],
            transaction_reference: reference || undefined,
            receipt_screenshot: screenshotUrl || undefined,
            payment_date: new Date().toISOString().split('T')[0],
            notes: notes || undefined,
          });
          refreshInvoices();
          refreshAnalytics();
        }}
      />
      <ViewInvoiceModal
        isOpen={showViewModal}
        onClose={() => {
          setShowViewModal(false);
          setViewInvoiceId(null);
        }}
        invoiceId={viewInvoiceId}
        onVerified={() => {
          refreshInvoices();
          refreshAnalytics();
        }}
      />
      <AddExpenseModal
        isOpen={showExpenseModal}
        onClose={() => setShowExpenseModal(false)}
        onAdd={async (data) => {
          await addExpense({
            category: data.category as ExpenseRecord['category'],
            description: data.description,
            amount: data.amount,
            expense_date: data.expense_date,
            payment_method:
              data.payment_method as ExpenseRecord['payment_method'],
            vendor_name: data.vendor_name || undefined,
            notes: data.notes || undefined,
          });
          refreshAnalytics();
        }}
      />
      <RefundDepositModal
        isOpen={showRefundModal}
        onClose={() => {
          setShowRefundModal(false);
          setSelectedDeposit(null);
        }}
        deposit={selectedDeposit}
        onRefund={async (depositId, refundAmount, deductions, date) => {
          await refundDeposit(depositId, refundAmount, deductions, date);
          refreshAnalytics();
        }}
      />
      <SplitRoomBillModal
        isOpen={showSplitModal}
        onClose={() => setShowSplitModal(false)}
        onSuccess={() => {
          refreshInvoices();
          refreshAnalytics();
        }}
      />
    </div>
  );
}
