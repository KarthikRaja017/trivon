"use client";

import React, { useState, useEffect, useRef } from "react";
import Portal from "../ui/Portal";
import { X, Coins, QrCode, Upload, Eye, Image, Trash2, Loader2, Check } from "lucide-react";
import { RentInvoice } from "../../types/financials";
import api from "../../lib/axios";

export const formatIndianCurrency = (amount: number): string =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(amount);

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: RentInvoice | null;
  onRecord: (invoiceId: string, amount: number, method: string, reference: string, notes: string, screenshotUrl: string) => void;
}

export default function RecordPaymentModal({ isOpen, onClose, invoice, onRecord }: RecordPaymentModalProps) {
  const [amount, setAmount] = useState<number>(invoice?.total_amount || 0);
  const [method, setMethod] = useState("upi");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [upiSettings, setUpiSettings] = useState<{ owner_upi_id?: string; owner_upi_name?: string } | null>(null);

  // Screenshot Upload States
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load UPI credentials whenever the modal opens
  useEffect(() => {
    if (isOpen) {
      api.get("/financials/settings")
        .then(res => {
          if (res.data?.data) {
            setUpiSettings(res.data.data);
          }
        })
        .catch(err => console.error("Failed to load UPI settings in payment modal", err));
    }
  }, [isOpen]);

  // Sync state with invoice on load
  useEffect(() => {
    if (invoice) {
      setAmount(invoice.total_amount);
      setScreenshotUrl("");
      setReference("");
      setNotes("");
    }
  }, [invoice]);

  if (!isOpen || !invoice) return null;

  const handleScreenshotChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await api.post("/financials/payments/upload-screenshot", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      if (res.data?.data?.screenshot_url) {
        setScreenshotUrl(res.data.data.screenshot_url);
      }
    } catch (err: any) {
      console.error(err);
      alert(err.response?.data?.message || "Failed to upload screenshot.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (method === "upi" && !screenshotUrl) {
      alert("Please upload the payment receipt screenshot proof before confirming the UPI transaction.");
      return;
    }
    setLoading(true);
    setTimeout(() => {
      onRecord(invoice.id, amount, method, reference, notes, screenshotUrl);
      setLoading(false);
      setSuccess(true);
      setTimeout(() => { 
        setSuccess(false); 
        setReference(""); 
        setNotes(""); 
        setScreenshotUrl("");
        onClose(); 
      }, 1200);
    }, 900);
  };

  // Only UPI and Cash as strictly required by the owner!
  const methods = [
    { value: "upi", label: "UPI" },
    { value: "cash", label: "Cash" },
  ];

  // Dynamic UPI Deep-link standard parameters
  const ownerUpiId = upiSettings?.owner_upi_id;
  const ownerUpiName = upiSettings?.owner_upi_name || "Trivon PG Payee";
  
  const upiUrl = ownerUpiId 
    ? `upi://pay?pa=${ownerUpiId}&pn=${encodeURIComponent(ownerUpiName)}&am=${amount}&tn=${invoice.invoice_number}&cu=INR`
    : "";

  const qrImageUrl = upiUrl
    ? `https://api.qrserver.com/v1/create-qr-code/?size=250x250&margin=10&data=${encodeURIComponent(upiUrl)}`
    : "";

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
        <div onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-md" />
        <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6 overflow-y-auto max-h-[90vh]">
          
          <div className="flex items-center justify-between pb-4 border-b border-border/80">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-success/10 text-success rounded-lg flex items-center justify-center">
                <Coins size={16} />
              </div>
              <div>
                <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">Record Payment</h3>
                <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">{invoice.invoice_number} · {invoice.resident_name}</p>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none">
              <X size={18} />
            </button>
          </div>

          {success ? (
            <div className="py-12 text-center">
              <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4 text-xl">✓</div>
              <h5 className="font-extrabold text-success text-sm uppercase tracking-widest">Payment Recorded!</h5>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 pt-4 font-sans text-xs">
              
              <div className="bg-[#F8F9FC] border border-border/60 rounded-xl p-3.5 flex justify-between items-center">
                <div>
                  <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Invoice Total</p>
                  <p className="text-xl font-black text-textPrimary mt-0.5">{formatIndianCurrency(invoice.total_amount)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">Due Date</p>
                  <p className="font-bold text-textSecondary mt-0.5">{new Date(invoice.due_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}</p>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Amount Received (₹)</label>
                <input 
                  type="number" 
                  required 
                  min={1} 
                  max={invoice.total_amount} 
                  value={amount}
                  onChange={e => setAmount(Number(e.target.value))}
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-bold text-base outline-none focus:border-primary transition-colors font-mono" 
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Payment Method</label>
                <div className="grid grid-cols-2 gap-3">
                  {methods.map(m => (
                    <button 
                      key={m.value} 
                      type="button" 
                      onClick={() => setMethod(m.value)}
                      className={`py-3 rounded-xl border text-xs font-black uppercase tracking-wider transition-all outline-none ${
                        method === m.value ? "border-primary bg-primary text-white shadow-sm" : "border-border bg-[#F8F9FC] text-textSecondary hover:border-primary/40"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* DYNAMIC UPI DEEP-LINK & QR CODE GENERATOR */}
              {method === "upi" && (
                <div className="animate-fadeIn space-y-4">
                  {ownerUpiId ? (
                    <div className="bg-[#F4F6FF] border border-primary/20 rounded-2xl p-4 flex flex-col items-center justify-center space-y-3 shadow-sm text-center">
                      <div className="flex items-center gap-1.5 text-primary text-[10px] font-extrabold uppercase tracking-widest">
                        <QrCode size={14} />
                        Dynamic UPI QR Code
                      </div>
                      
                      {/* Premium QR Code Image */}
                      <div className="bg-white p-3 rounded-2xl border border-border/80 shadow-md">
                        <img 
                          src={qrImageUrl} 
                          alt="UPI QR Code" 
                          className="w-44 h-44 object-contain mx-auto" 
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <p className="text-[10px] text-textSecondary font-bold">
                          Scan to pay with <span className="text-primary">GPay</span>, <span className="text-primary">PhonePe</span>, <span className="text-primary">Paytm</span>
                        </p>
                        <p className="text-[9px] text-textMuted font-bold font-mono select-all">
                          Payee: {ownerUpiName} · {ownerUpiId}
                        </p>
                      </div>

                      {/* Direct launch link for mobile devices */}
                      <a
                        href={upiUrl}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white text-[10px] font-extrabold uppercase tracking-widest rounded-xl hover:bg-primary/90 transition-all active:scale-[0.98] shadow-md shadow-primary/10"
                      >
                        Open In UPI App
                      </a>
                    </div>
                  ) : (
                    <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-2xl text-amber-800 text-[10px] font-bold leading-normal flex items-start gap-2.5">
                      <span className="text-lg">⚠</span>
                      <div>
                        <p className="font-extrabold uppercase tracking-wider text-amber-900">UPI Payments Not Configured</p>
                        <p className="font-medium mt-0.5">Please add your UPI VPA credentials inside <strong>Settings</strong> to enable dynamic checkout QR codes.</p>
                      </div>
                    </div>
                  )}

                  {/* UPI Verification Guidelines */}
                  <div className="p-3 bg-[#EEF3FF] rounded-xl border border-primary/10 text-[10px] text-[#4F7CFF] font-bold space-y-1 leading-normal">
                    <p className="font-extrabold uppercase tracking-wider text-primary">How to verify GPay / PhonePe credits:</p>
                    <ul className="list-disc pl-3.5 space-y-0.5 font-medium">
                      <li>The QR code pre-fills the unique Invoice Number <strong className="font-bold underline select-all">{invoice.invoice_number}</strong> inside the transaction notes automatically.</li>
                      <li>When checking your merchant bank account or PhonePe statement, simply locate the transaction containing the note <strong className="font-bold">{invoice.invoice_number}</strong> to confirm receipt instantly!</li>
                    </ul>
                  </div>
                </div>
              )}

              {/* PAYMENT RECEIPT / TRANSACTION SCREENSHOT UPLOADER */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                  Payment Receipt Screenshot
                </label>
                
                {screenshotUrl ? (
                  <div className="border border-success/30 bg-[#EDFDF3]/40 rounded-xl p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 bg-white rounded-lg border border-success/15 overflow-hidden flex items-center justify-center shrink-0">
                        <img src={screenshotUrl} alt="Receipt Screenshot" className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-success font-extrabold text-[10px] uppercase tracking-wider flex items-center gap-1">
                          <Check size={12} className="stroke-[3]" /> Screenshot Uploaded
                        </p>
                        <a 
                          href={screenshotUrl} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="text-[9px] text-[#4F7CFF] hover:underline font-bold font-mono truncate block"
                        >
                          View receipt image
                        </a>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setScreenshotUrl("")}
                      className="p-1.5 hover:bg-red-50 text-danger rounded-lg transition-colors outline-none shrink-0"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-border/80 rounded-xl p-4 text-center bg-[#F8F9FC] hover:bg-primary/5 hover:border-primary/30 transition-all cursor-pointer select-none"
                  >
                    <input 
                      type="file" 
                      accept="image/*" 
                      ref={fileInputRef}
                      onChange={handleScreenshotChange}
                      className="hidden" 
                    />
                    <div className="text-center space-y-1 text-textSecondary">
                      {isUploading ? (
                        <>
                          <Loader2 size={16} className="animate-spin text-primary mx-auto mb-1" />
                          <p className="text-[10px] font-bold text-primary">Uploading transaction receipt...</p>
                        </>
                      ) : (
                        <>
                          <Upload size={16} className="text-textMuted mx-auto mb-1" />
                          <p className="text-[10px] font-bold">Click to upload transfer screenshot proof</p>
                          <p className="text-[9px] text-textMuted font-medium">Supports JPG, PNG (Max 5MB)</p>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Transaction Reference / UTR Number</label>
                <input 
                  value={reference} 
                  onChange={e => setReference(e.target.value)}
                  placeholder="e.g. UTR ID or Google Pay Txn ID"
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors font-mono" 
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Notes</label>
                <textarea 
                  value={notes} 
                  onChange={e => setNotes(e.target.value)}
                  rows={2} 
                  placeholder="Any additional remarks..."
                  className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors resize-none" 
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
                <button 
                  type="button" 
                  onClick={onClose}
                  className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading || isUploading}
                  className="bg-success hover:bg-success/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60"
                >
                  {loading ? "Recording..." : "Confirm Payment"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </Portal>
  );
}
