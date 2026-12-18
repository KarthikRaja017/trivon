"use client";

import React from "react";
import Link from "next/link";
import { formatINR } from "../../../lib/utils";
import { IndianRupee, Clock, ArrowRight, MessageSquareOff, Info } from "lucide-react";

/**
 * Legacy /billing route. The live billing module is /dashboard/financials;
 * this page previews the layout with clearly-labelled demo data so old
 * links do not dead-end. No payment or WhatsApp action here is live.
 */
const DEMO_INVOICES = [
  { id: "INV-2901", resident: "Demo Resident A", room: "Room 102", type: "Monthly Rent", amount: 12500, status: "pending", dueDate: "25-May-2026" },
  { id: "INV-2902", resident: "Demo Resident B", room: "Room 204", type: "Monthly Rent", amount: 14000, status: "paid", dueDate: "20-May-2026" },
  { id: "INV-2903", resident: "Demo Resident C", room: "Room 105", type: "Electricity Bill", amount: 1200, status: "pending", dueDate: "28-May-2026" },
  { id: "INV-2904", resident: "Demo Resident D", room: "Room 301", type: "Monthly Rent", amount: 11000, status: "paid", dueDate: "10-May-2026" },
];

export default function BillingPage() {
  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-12">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-slate-500">
        <Link href="/dashboard" className="hover:text-orange-600">Dashboard</Link>
        <span className="mx-1.5">/</span>
        <span className="text-slate-800">Billing preview</span>
      </nav>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-block text-[10px] font-extrabold text-orange-700 bg-orange-50 border border-orange-200 uppercase tracking-widest px-2.5 py-1 rounded-full">
            Demo preview
          </span>
          <h1 className="font-extrabold text-3xl text-slate-900 tracking-tight">
            Financials &amp; Automated Billing
          </h1>
          <p className="text-slate-600 text-sm max-w-xl">
            Pro-rata rent, late fees, electricity splits, deposits, dues and GST
            invoices live in the Financials module. Figures below are demo data
            for layout preview only.
          </p>
        </div>
        <Link
          href="/dashboard/financials"
          className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl shadow-sm shrink-0"
        >
          Open Financials <ArrowRight size={14} />
        </Link>
      </div>

      <div className="flex gap-3 p-4 bg-teal-50 border border-teal-200 rounded-2xl text-teal-900">
        <Info size={18} className="shrink-0 mt-0.5" />
        <p className="text-xs font-semibold leading-relaxed">
          Online collection is not live yet: connect Razorpay in Settings to
          enable payment links, and connect WhatsApp Business to enable
          reminders. Until then, record UPI/cash payments manually in Financials.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label: "Total Outstanding Rent (demo)", value: formatINR(45200), sub: "Across demo overdue accounts", icon: Clock, cls: "bg-orange-50 text-orange-600" },
          { label: "Collected This Month (demo)", value: formatINR(340000), sub: "Demo reconciliation figure", icon: IndianRupee, cls: "bg-teal-50 text-teal-600" },
          { label: "Payment Mode Share (demo)", value: "92% UPI", sub: "Demo data — no gateway connected", icon: IndianRupee, cls: "bg-violet-50 text-violet-600" },
        ].map((card) => (
          <div key={card.label} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-2">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.cls}`}>
              <card.icon size={18} />
            </div>
            <span className="block text-[10px] text-slate-500 font-extrabold uppercase tracking-widest">{card.label}</span>
            <h3 className="font-black text-2xl text-slate-900">{card.value}</h3>
            <p className="text-[11px] text-slate-500 font-medium">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="bg-white p-5 md:p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <h2 className="font-bold text-lg text-slate-900">
          Invoices Tracker <span className="text-xs font-semibold text-slate-400">(demo data)</span>
        </h2>
        <div className="overflow-x-auto w-full">
          <table className="w-full min-w-[640px] text-left text-sm text-slate-600">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-[10px] font-extrabold uppercase tracking-widest">
                <th className="py-3 px-3">Invoice ID</th>
                <th className="py-3 px-3">Resident</th>
                <th className="py-3 px-3">Type</th>
                <th className="py-3 px-3">Amount</th>
                <th className="py-3 px-3">Due Date</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Reminder</th>
              </tr>
            </thead>
            <tbody>
              {DEMO_INVOICES.map((inv) => (
                <tr key={inv.id} className="border-b border-slate-100 hover:bg-orange-50/50 transition-colors">
                  <td className="py-3.5 px-3 font-bold text-slate-900">{inv.id}</td>
                  <td className="py-3.5 px-3">
                    <p className="text-slate-900 font-medium">{inv.resident}</p>
                    <p className="text-[11px] text-slate-500">{inv.room}</p>
                  </td>
                  <td className="py-3.5 px-3">{inv.type}</td>
                  <td className="py-3.5 px-3 text-slate-900 font-bold">{formatINR(inv.amount)}</td>
                  <td className="py-3.5 px-3">{inv.dueDate}</td>
                  <td className="py-3.5 px-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase ${inv.status === "paid" ? "bg-teal-50 text-teal-700 border-teal-200" : "bg-orange-50 text-orange-700 border-orange-200"}`}>
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-right">
                    {inv.status === "pending" ? (
                      <button
                        type="button"
                        disabled
                        title="Connect WhatsApp Business to enable reminders"
                        className="py-1.5 px-3 bg-slate-100 text-slate-400 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 cursor-not-allowed"
                      >
                        <MessageSquareOff size={12} />
                        Connect WhatsApp to enable
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400 font-semibold">Settled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
