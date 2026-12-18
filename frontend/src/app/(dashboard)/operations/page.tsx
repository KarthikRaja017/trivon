"use client";

import React, { useState } from "react";
import { Wrench, Plus, CheckCircle2, Clock, AlertTriangle } from "lucide-react";

export default function OperationsPage() {
  const [tickets, setTickets] = useState([
    { id: "OP-401", title: "AC cooling issue in Room 102", priority: "high", status: "assigned", room: "102", date: "18-May-2026" },
    { id: "OP-402", title: "Bathroom geyser not working", priority: "medium", status: "pending", room: "304", date: "17-May-2026" },
    { id: "OP-403", title: "Study desk chair broken", priority: "low", status: "resolved", room: "205", date: "15-May-2026" }
  ]);

  const [newTitle, setNewTitle] = useState("");
  const [newRoom, setNewRoom] = useState("");
  const [newPriority, setNewPriority] = useState("medium");

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newRoom) return;

    const newTicket = {
      id: `OP-${Math.floor(100 + Math.random() * 900)}`,
      title: newTitle,
      room: newRoom,
      priority: newPriority,
      status: "pending",
      date: new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    };

    setTickets([newTicket, ...tickets]);
    setNewTitle("");
    setNewRoom("");
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="space-y-2">
        <span className="text-xs font-semibold text-accent uppercase tracking-wider">
          Module 3
        </span>
        <h1 className="font-heading font-extrabold text-3xl text-white tracking-tight">
          Operations & Maintenance
        </h1>
        <p className="text-trivonNavy-300 text-sm max-w-xl">
          Track property maintenance tickets, log new room complaints, assign tasks to staff members, and audit solved tasks.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Ticket logging form */}
        <div className="glass-card p-6 rounded-2xl border border-white/5 space-y-4">
          <h2 className="font-heading font-bold text-lg text-white flex items-center gap-2">
            <Plus size={18} className="text-accent" />
            Log New Ticket
          </h2>
          <form onSubmit={handleCreateTicket} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-xs font-semibold text-trivonNavy-200" htmlFor="ticket_title">
                Issue Description
              </label>
              <input
                id="ticket_title"
                type="text"
                placeholder="Water leakage in sink"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full p-2.5 glass-input text-xs"
                required
              />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-trivonNavy-200" htmlFor="ticket_room">
                  Room Number
                </label>
                <input
                  id="ticket_room"
                  type="text"
                  placeholder="102"
                  value={newRoom}
                  onChange={(e) => setNewRoom(e.target.value)}
                  className="w-full p-2.5 glass-input text-xs"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-semibold text-trivonNavy-200" htmlFor="ticket_priority">
                  Urgency / Priority
                </label>
                <select
                  id="ticket_priority"
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="w-full p-2.5 glass-input text-xs bg-trivonNavy-800 border-white/10"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-accent hover:bg-accent/90 text-white font-semibold text-xs rounded-lg transition-colors btn-glow-saffron flex items-center justify-center gap-1.5"
            >
              <Wrench size={14} />
              Register Issue
            </button>
          </form>
        </div>

        {/* Maintenance checklist logs */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-heading font-bold text-xl text-white">Active Operational Tickets</h2>
          <div className="space-y-4">
            {tickets.map((t) => (
              <div key={t.id} className="glass-card p-5 rounded-xl border border-white/5 flex justify-between items-center gap-4 hover:border-white/10 transition-colors">
                <div className="flex gap-4">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                    t.priority === "high"
                      ? "bg-red-500/10 text-red-400 border border-red-500/20"
                      : t.priority === "medium"
                      ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                      : "bg-indigo-500/10 text-indigo-400 border border-indigo-500/20"
                  }`}>
                    <AlertTriangle size={18} />
                  </div>
                  <div>
                    <h3 className="font-heading font-bold text-white text-sm">{t.title}</h3>
                    <p className="text-trivonNavy-400 text-xs mt-1">Room {t.room} • logged on {t.date}</p>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-2 shrink-0">
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded border uppercase tracking-wider ${
                    t.status === "resolved"
                      ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      : t.status === "assigned"
                      ? "bg-indigo-500/10 text-indigo-400 border-indigo-500/20"
                      : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                  }`}>
                    {t.status}
                  </span>
                  <span className="text-[10px] text-trivonNavy-300 font-bold uppercase">
                    Priority: {t.priority}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
