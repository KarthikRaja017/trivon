"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Wrench, Plus, AlertTriangle, ArrowRight, Info } from "lucide-react";

interface DemoTicket {
  id: string;
  title: string;
  priority: string;
  status: string;
  room: string;
  date: string;
}

/**
 * Legacy /operations route. Live tickets (with SLA, vendors, KYC, notice and
 * room audit) are in /dashboard/maintenance. This preview keeps entries in
 * local state only and says so — nothing here is saved to the server.
 */
export default function OperationsPage() {
  const [tickets, setTickets] = useState<DemoTicket[]>([
    { id: "OP-401", title: "AC cooling issue in Room 102 (demo)", priority: "high", status: "assigned", room: "102", date: "18-May-2026" },
    { id: "OP-402", title: "Bathroom geyser not working (demo)", priority: "medium", status: "pending", room: "304", date: "17-May-2026" },
    { id: "OP-403", title: "Study desk chair broken (demo)", priority: "low", status: "resolved", room: "205", date: "15-May-2026" },
  ]);
  const [newTitle, setNewTitle] = useState("");
  const [newRoom, setNewRoom] = useState("");
  const [newPriority, setNewPriority] = useState("medium");

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newRoom.trim()) return;
    setTickets([
      {
        id: `OP-${Math.floor(100 + Math.random() * 900)}`,
        title: newTitle.trim(),
        room: newRoom.trim(),
        priority: newPriority,
        status: "pending",
        date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }),
      },
      ...tickets,
    ]);
    setNewTitle("");
    setNewRoom("");
  };

  const inputCls =
    "w-full p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-900 outline-none focus:bg-white focus:border-orange-400";

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-12">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-slate-500">
        <Link href="/dashboard" className="hover:text-orange-600">Dashboard</Link>
        <span className="mx-1.5">/</span>
        <span className="text-slate-800">Operations preview</span>
      </nav>

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <span className="inline-block text-[10px] font-extrabold text-orange-700 bg-orange-50 border border-orange-200 uppercase tracking-widest px-2.5 py-1 rounded-full">
            Demo preview
          </span>
          <h1 className="font-extrabold text-3xl text-slate-900 tracking-tight">
            Operations &amp; Maintenance
          </h1>
          <p className="text-slate-600 text-sm max-w-xl">
            Live maintenance tickets with SLA tracking, vendor assignment, KYC,
            notice periods and room audits are in the Maintenance module.
          </p>
        </div>
        <Link
          href="/dashboard/maintenance"
          className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider px-5 py-3 rounded-xl shadow-sm shrink-0"
        >
          Open Maintenance <ArrowRight size={14} />
        </Link>
      </div>

      <div className="flex gap-3 p-4 bg-violet-50 border border-violet-200 rounded-2xl text-violet-900">
        <Info size={18} className="shrink-0 mt-0.5" />
        <p className="text-xs font-semibold leading-relaxed">
          Tickets added on this preview page are kept in your browser only and
          are not saved. Use Maintenance to log a real ticket.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h2 className="font-bold text-base text-slate-900 flex items-center gap-2">
            <Plus size={18} className="text-orange-500" /> Log New Ticket (preview)
          </h2>
          <form onSubmit={handleCreateTicket} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-slate-700" htmlFor="ticket_title">
                Issue Description
              </label>
              <input
                id="ticket_title"
                type="text"
                placeholder="Water leakage in sink"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className={inputCls}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700" htmlFor="ticket_room">
                  Room Number
                </label>
                <input
                  id="ticket_room"
                  type="text"
                  placeholder="102"
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  className={inputCls}
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-700" htmlFor="ticket_priority">
                  Urgency / Priority
                </label>
                <select
                  id="ticket_priority"
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className={inputCls}
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5"
            >
              <Wrench size={14} /> Add to Preview List
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-bold text-lg text-slate-900">
            Operational Tickets <span className="text-xs font-semibold text-slate-400">(demo data)</span>
          </h2>
          {tickets.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-sm font-semibold text-slate-500">
              No tickets yet. Add one from the form, or log a real ticket in Maintenance.
            </div>
          ) : (
            <div className="space-y-3">
              {tickets.map((t) => (
                <div key={t.id} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex justify-between items-center gap-4">
                  <div className="flex gap-3 min-w-0">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                      t.priority === "high"
                        ? "bg-red-50 text-red-600 border-red-200"
                        : t.priority === "medium"
                        ? "bg-orange-50 text-orange-600 border-orange-200"
                        : "bg-violet-50 text-violet-600 border-violet-200"
                    }`}>
                      <AlertTriangle size={18} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-slate-900 text-sm truncate">{t.title}</h3>
                      <p className="text-slate-500 text-xs mt-0.5">Room {t.room} • logged on {t.date}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border uppercase tracking-wider ${
                      t.status === "resolved"
                        ? "bg-teal-50 text-teal-700 border-teal-200"
                        : t.status === "assigned"
                        ? "bg-violet-50 text-violet-700 border-violet-200"
                        : "bg-orange-50 text-orange-700 border-orange-200"
                    }`}>
                      {t.status}
                    </span>
                    <span className="text-[10px] text-slate-500 font-bold uppercase">
                      Priority: {t.priority}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
