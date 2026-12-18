"use client";

import React, { useState, useEffect } from "react";
import Portal from "../ui/Portal";
import { X, FileText, CheckCircle2, ShieldCheck, User, Phone, Mail, Home, ArrowRight, Loader2, Maximize2 } from "lucide-react";
import { RentInvoice, RentPayment } from "../../types/financials";
import { formatIndianCurrency } from "./RecordPaymentModal";
import api from "../../lib/axios";
import InvoiceStatusBadge from "./InvoiceStatusBadge";

interface ViewInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoiceId: string | null;
  onVerified?: () => void;
}

export default function ViewInvoiceModal({ isOpen, onClose, invoiceId, onVerified }: ViewInvoiceModalProps) {
  const [invoice, setInvoice] = useState<RentInvoice | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [zoomScreenshot, setZoomScreenshot] = useState<string | null>(null);

  const fetchInvoiceDetails = async () => {
    if (!invoiceId) return;
    setLoading(true);
    try {
      const res = await api.get(`/financials/invoices/${invoiceId}`);
      if (res.data?.data) {
        setInvoice(res.data.data);
      }
    } catch (err) {
      console.error("Failed to load invoice details", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && invoiceId) {
      fetchInvoiceDetails();
    }
  }, [isOpen, invoiceId]);

  if (!isOpen || !invoiceId) return null;

  const handleVerify = async (paymentId: string) => {
    setVerifying(paymentId);
    try {
      await api.post(`/financials/payments/${paymentId}/verify`);
      await fetchInvoiceDetails();
      if (onVerified) onVerified();
    } catch (err) {
      console.error("Failed to verify payment", err);
      alert("Failed to verify payment. Please try again.");
    } finally {
      setVerifying(null);
    }
  };

  const getMonthName = (monthNum: number) => {
    return new Date(2026, monthNum - 1).toLocaleString("en-IN", { month: "long" });
  };

  const otherAndFees = (invoice?.other_charges || 0) + (invoice?.late_fee || 0);

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
        <div onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-md" />
        
        <div className="relative bg-white w-full max-w-2xl rounded-3xl border border-border shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
          {/* Modal Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border/80 bg-slate-50/50">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 bg-primary/10 text-primary rounded-xl flex items-center justify-center">
                <FileText size={18} className="stroke-[2.5]" />
              </div>
              <div>
                <h3 className="font-extrabold text-textPrimary text-base uppercase tracking-wider">Invoice Details</h3>
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                  {invoice?.invoice_number || "Loading..."} · {invoice ? `${getMonthName(invoice.billing_month)} ${invoice.billing_year}` : ""}
                </p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
              <X size={20} />
            </button>
          </div>

          {/* Modal Body */}
          <div className="p-6 overflow-y-auto flex-1 space-y-6 font-sans text-xs">
            {loading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-3">
                <Loader2 size={32} className="animate-spin text-primary stroke-[2.5]" />
                <p className="text-[11px] font-extrabold text-textMuted uppercase tracking-widest">Fetching details...</p>
              </div>
            ) : invoice ? (
              <>
                {/* Status and Summary row */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-hoverBg/25 border border-border/40 p-4 rounded-2xl">
                  <div>
                    <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Invoice Status</p>
                    <div className="mt-1 flex items-center gap-2">
                      <InvoiceStatusBadge status={invoice.status} />
                      {invoice.status === "paid" && (
                        <span className="inline-flex items-center gap-1 bg-success/8 text-success px-2.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-widest">
                          <ShieldCheck size={10} className="stroke-[3]" /> All Cleared
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Total Amount Due</p>
                    <p className="text-2xl font-black text-textPrimary mt-0.5 font-mono">
                      {formatIndianCurrency(invoice.total_amount)}
                    </p>
                  </div>
                </div>

                {/* Resident Profile Grid */}
                <div className="space-y-2">
                  <h4 className="text-[10px] font-extrabold text-textPrimary uppercase tracking-widest">Resident Details</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white border border-border/60 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center text-textSecondary shrink-0">
                        <User size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Name</p>
                        <p className="font-bold text-textPrimary text-sm">{invoice.resident_name || "Unknown Resident"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center text-textSecondary shrink-0">
                        <Home size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Room Allocation</p>
                        <p className="font-bold text-textPrimary text-sm">Room {invoice.room || "—"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center text-textSecondary shrink-0">
                        <Phone size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Phone</p>
                        <p className="font-bold text-textPrimary font-mono">{invoice.phone || "—"}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center text-textSecondary shrink-0">
                        <Mail size={16} />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Email Address</p>
                        <p className="font-bold text-textPrimary font-mono truncate max-w-[180px]">{invoice.email || "—"}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bill Breakdowns */}
                <div className="space-y-2">
                  <h4 className="text-[10px] font-extrabold text-textPrimary uppercase tracking-widest">Bill Breakdowns</h4>
                  <div className="bg-white border border-border/60 rounded-2xl overflow-hidden shadow-sm">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-border/40 bg-slate-50/50 text-[9px] font-extrabold text-textMuted uppercase tracking-wider">
                          <th className="py-2.5 px-4">Particulars</th>
                          <th className="py-2.5 px-4 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="font-semibold text-textSecondary divide-y divide-border/30">
                        <tr>
                          <td className="py-2.5 px-4 font-bold text-textPrimary">Base Monthly Rent</td>
                          <td className="py-2.5 px-4 text-right font-mono font-bold text-textPrimary">
                            {formatIndianCurrency(invoice.rent_amount)}
                          </td>
                        </tr>
                        {invoice.meal_amount > 0 && (
                          <tr>
                            <td className="py-2.5 px-4">Meal Plan Subscription</td>
                            <td className="py-2.5 px-4 text-right font-mono">
                              {formatIndianCurrency(invoice.meal_amount)}
                            </td>
                          </tr>
                        )}
                        {otherAndFees > 0 && (
                          <tr>
                            <td className="py-2.5 px-4">Other Services & Fees</td>
                            <td className="py-2.5 px-4 text-right font-mono">
                              {formatIndianCurrency(otherAndFees)}
                            </td>
                          </tr>
                        )}
                        {invoice.discount > 0 && (
                          <tr className="text-success bg-success/5">
                            <td className="py-2.5 px-4 font-bold">Applied Promotion / Discount</td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold">
                              -{formatIndianCurrency(invoice.discount)}
                            </td>
                          </tr>
                        )}
                        <tr className="bg-slate-50/50 font-black text-textPrimary text-sm">
                          <td className="py-3 px-4">Grand Total</td>
                          <td className="py-3 px-4 text-right font-mono text-base">
                            {formatIndianCurrency(invoice.total_amount)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Payments Section */}
                <div className="space-y-3 pt-2">
                  <h4 className="text-[10px] font-extrabold text-textPrimary uppercase tracking-widest">Payments & Verification</h4>
                  
                  {(!invoice.payments || invoice.payments.length === 0) ? (
                    <div className="border border-dashed border-border/80 rounded-2xl p-6 text-center select-none bg-slate-50/30">
                      <p className="font-bold text-textSecondary">No payments recorded against this invoice yet.</p>
                      <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                        Please record a cash or UPI payment from the action menu.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {invoice.payments.map((payment: any) => (
                        <div key={payment.id} className="border border-border/70 rounded-2xl p-4 bg-white shadow-sm space-y-4">
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pb-3 border-b border-border/40">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-black text-textPrimary font-mono text-sm">
                                  {formatIndianCurrency(payment.amount_paid)}
                                </span>
                                <span className={`inline-flex items-center justify-center text-[9px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full ${
                                  payment.payment_method === "upi" ? "bg-[#FFF3E8] text-[#FF6B00]" : "bg-[#E6F7EC] text-[#16A34A]"
                                }`}>
                                  {payment.payment_method}
                                </span>
                                {payment.is_verified ? (
                                  <span className="inline-flex items-center gap-0.5 text-success bg-success/8 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-widest">
                                    ✓ Verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-widest">
                                    ⚠ Pending Verification
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
                                Receipt: {payment.receipt_number} · Ref: {payment.transaction_reference || "N/A"}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Date Recorded</p>
                              <p className="font-bold text-textSecondary mt-0.5">
                                {new Date(payment.payment_date).toLocaleDateString("en-IN", {
                                  day: "2-digit",
                                  month: "short",
                                  year: "numeric"
                                })}
                              </p>
                            </div>
                          </div>

                          {/* Verification and Screenshot Section */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Receipt Screenshot Box */}
                            <div className="space-y-1.5">
                              <p className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                                Uploaded Receipt Proof
                              </p>
                              {payment.receipt_screenshot ? (
                                <div className="relative group border border-border/80 rounded-xl overflow-hidden aspect-[4/3] bg-slate-50 flex items-center justify-center">
                                  <img 
                                    src={payment.receipt_screenshot} 
                                    alt="Transaction Proof" 
                                    className="max-h-full max-w-full object-contain cursor-zoom-in"
                                    onClick={() => setZoomScreenshot(payment.receipt_screenshot)}
                                  />
                                  <button 
                                    onClick={() => setZoomScreenshot(payment.receipt_screenshot)}
                                    className="absolute bottom-2.5 right-2.5 p-1.5 bg-black/60 hover:bg-black/85 text-white rounded-lg transition-colors outline-none shadow-md"
                                    title="View Full Size"
                                  >
                                    <Maximize2 size={13} />
                                  </button>
                                </div>
                              ) : (
                                <div className="border border-dashed border-border/80 bg-slate-50/40 rounded-xl p-6 text-center select-none flex flex-col justify-center items-center aspect-[4/3]">
                                  <p className="font-bold text-textMuted">No screenshot proof provided.</p>
                                  <p className="text-[9px] text-textMuted/80 font-bold uppercase tracking-wider mt-0.5">
                                    Direct record or cash settlement
                                  </p>
                                </div>
                              )}
                            </div>

                            {/* Verification Actions widget */}
                            <div className="flex flex-col justify-center space-y-3 bg-[#FFFDFB] border border-border/40 p-4 rounded-xl">
                              <div className="flex items-start gap-2.5">
                                <div className="w-5 h-5 rounded-full bg-primary/8 text-primary flex items-center justify-center shrink-0 text-[10px] font-black">
                                  i
                                </div>
                                <div className="space-y-1">
                                  <p className="font-extrabold text-textPrimary text-[10px] uppercase tracking-wider">Audit Guideline</p>
                                  <p className="text-textMuted font-medium text-[10px] leading-normal">
                                    Match the reference/UTR with your bank statement before marking it as verified. Verified credits instantly contribute to monthly business collected stats.
                                  </p>
                                </div>
                              </div>

                              {payment.is_verified ? (
                                <div className="border border-success/30 bg-[#E6F7EC] rounded-xl p-3 flex items-center gap-2 text-success font-extrabold text-[10px] uppercase tracking-wider">
                                  <ShieldCheck size={16} className="stroke-[2.5]" />
                                  Payment is Fully Audited & Verified
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={verifying === payment.id}
                                  onClick={() => handleVerify(payment.id)}
                                  className="w-full flex items-center justify-center gap-2 bg-success hover:bg-success/90 text-white py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all select-none shadow-md shadow-success/15 active:scale-[0.98] disabled:opacity-60"
                                >
                                  {verifying === payment.id ? (
                                    <>
                                      <Loader2 size={14} className="animate-spin" /> Verifying Credit...
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 size={14} className="stroke-[2.5]" /> Verify & Approve Credit
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-12 text-center">
                <p className="font-bold text-textPrimary text-sm">Failed to load invoice information.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Screenshot Expand Zoom Modal Overlay */}
      {zoomScreenshot && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4">
          <button 
            onClick={() => setZoomScreenshot(null)}
            className="absolute top-4 right-4 p-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors outline-none"
            title="Close Zoom"
          >
            <X size={24} />
          </button>
          <img 
            src={zoomScreenshot} 
            alt="Receipt Zoomed" 
            className="max-w-full max-h-full object-contain rounded-lg shadow-2xl select-none"
          />
        </div>
      )}
    </Portal>
  );
}
