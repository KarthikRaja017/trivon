"use client";

import React, { useState } from "react";
import { formatINR } from "../../../lib/utils";
import { IndianRupee, Clock, ArrowUpRight, MessageSquareCode } from "lucide-react";

export default function BillingPage() {
  const [sentWhatsappId, setSentWhatsappId] = useState<string | null>(null);

  const invoices = [
    { id: "INV-2901", resident: "Aarav Sharma", room: "Room 102", type: "Monthly Rent", amount: 12500, status: "pending", dueDate: "25-May-2026" },
    { id: "INV-2902", resident: "Kabir Mehta", room: "Room 204", type: "Monthly Rent", amount: 14000, status: "paid", dueDate: "20-May-2026" },
    { id: "INV-2903", resident: "Diya Patel", room: "Room 105", type: "Electricity Bills", amount: 1200, status: "pending", dueDate: "28-May-2026" },
    { id: "INV-2904", resident: "Amit Verma", room: "Room 301", type: "Monthly Rent", amount: 11000, status: "paid", dueDate: "10-May-2026" }
  ];

  const handleSendWhatsapp = (invId: string) => {
    setSentWhatsappId(invId);
    setTimeout(() => {
      setSentWhatsappId(null);
    }, 3000);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="space-y-2">
        <span className="text-xs font-semibold text-accent uppercase tracking-wider">
          Module 2
        </span>
        <h1 className="font-heading font-extrabold text-3xl text-white tracking-tight">
          Financials & Automated Billing
        </h1>
        <p className="text-trivonNavy-300 text-sm max-w-xl">
          Automate rent collection, trigger instant WhatsApp reminders, track transaction reconciliations, and review pending balances.
        </p>
      </div>

      {/* Financial stats summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-card p-6 rounded-xl border border-white/5 space-y-2">
          <span className="text-xs text-trivonNavy-400 font-semibold uppercase">Total Outstanding Rent</span>
          <h3 className="font-heading font-black text-2xl text-white">{formatINR(45200)}</h3>
          <p className="text-[10px] text-accent font-semibold">Across 8 overdue resident accounts</p>
        </div>
        <div className="glass-card p-6 rounded-xl border border-white/5 space-y-2">
          <span className="text-xs text-trivonNavy-400 font-semibold uppercase">Collected This Month</span>
          <h3 className="font-heading font-black text-2xl text-emerald-400">{formatINR(340000)}</h3>
          <p className="text-[10px] text-trivonNavy-400">Reconciliation Rate: 88.2%</p>
        </div>
        <div className="glass-card p-6 rounded-xl border border-white/5 space-y-2">
          <span className="text-xs text-trivonNavy-400 font-semibold uppercase">Payment Mode Share</span>
          <h3 className="font-heading font-black text-2xl text-white">92% UPI</h3>
          <p className="text-[10px] text-trivonNavy-400">Processed through Trivon Smart QR gateway</p>
        </div>
      </div>

      {/* Invoice tracker table */}
      <div className="glass-card p-6 rounded-2xl border border-white/5 space-y-6">
        <h2 className="font-heading font-bold text-xl text-white">Active Invoices Tracker</h2>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-sm text-trivonNavy-200">
            <thead>
              <tr className="border-b border-white/5 text-trivonNavy-400 text-xs font-bold uppercase">
                <th className="py-3 px-4">Invoice ID</th>
                <th className="py-3 px-4">Resident</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.map((inv) => (
                <tr key={inv.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-white">{inv.id}</td>
                  <td className="py-3.5 px-4">
                    <p className="text-white font-medium">{inv.resident}</p>
                    <p className="text-[10px] text-trivonNavy-400">{inv.room}</p>
                  </td>
                  <td className="py-3.5 px-4">{inv.type}</td>
                  <td className="py-3.5 px-4 text-white font-bold">{formatINR(inv.amount)}</td>
                  <td className="py-3.5 px-4">{inv.dueDate}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${
                        inv.status === "paid"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                          : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    {inv.status === "pending" ? (
                      <button
                        onClick={() => handleSendWhatsapp(inv.id)}
                        className="py-1 px-3 bg-accent hover:bg-accent/90 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 ml-auto"
                      >
                        <MessageSquareCode size={12} />
                        {sentWhatsappId === inv.id ? "Sent ✓" : "WhatsApp Remind"}
                      </button>
                    ) : (
                      <span className="text-xs text-trivonNavy-500 font-semibold">Settled</span>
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
