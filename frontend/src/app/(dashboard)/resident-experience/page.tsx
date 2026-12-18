"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Users, Megaphone, Send, Info, UtensilsCrossed, Wrench, LifeBuoy } from "lucide-react";

interface DemoMessage {
  id: string;
  sender: string;
  room: string;
  content: string;
  time: string;
}

/**
 * Resident experience preview: notice board / community channel with demo
 * messages. Polls, SOS, packages and room-change requests are structured in
 * the product plan but not live yet, so they are shown as disabled cards
 * instead of fake working actions.
 */
export default function ResidentExperiencePage() {
  const [messages, setMessages] = useState<DemoMessage[]>([
    { id: "msg-1", sender: "Demo Resident A", room: "Room 102", content: "Hey everyone, is the water geyser in Wing A working? (demo message)", time: "05:12 PM" },
    { id: "msg-2", sender: "Demo Resident C", room: "Room 105", content: "It is working for me — check the switch outside. (demo message)", time: "05:15 PM" },
    { id: "msg-3", sender: "Demo Resident B", room: "Room 204", content: "Table tennis in the recreation room tonight around 9? (demo message)", time: "05:22 PM" },
  ]);
  const [inputVal, setInputVal] = useState("");

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;
    setMessages([
      ...messages,
      {
        id: `msg-${Date.now()}`,
        sender: "You (preview)",
        room: "This browser only",
        content: inputVal.trim(),
        time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
      },
    ]);
    setInputVal("");
  };

  const quickLinks = [
    { href: "/dashboard/food", label: "My Meals & Tokens", icon: UtensilsCrossed, cls: "bg-orange-50 text-orange-600 border-orange-200" },
    { href: "/dashboard/maintenance", label: "Raise a Complaint", icon: Wrench, cls: "bg-teal-50 text-teal-600 border-teal-200" },
    { href: "/dashboard/help", label: "Help & Support", icon: LifeBuoy, cls: "bg-violet-50 text-violet-600 border-violet-200" },
  ];

  const notLive = [
    { title: "Community Polls", body: "Vote on menu, events and house rules. Enable push notifications (FCM) to launch polls." },
    { title: "SOS Alert", body: "One-tap emergency alert to staff. Not live yet — in an emergency, contact the guard cabin or your PG manager directly." },
    { title: "Package Desk", body: "Courier received / collected tracking at the front desk. Coming with the security module rollout." },
    { title: "Room Change Request", body: "Request a room or bed change with owner approval. Coming soon — ask your PG manager meanwhile." },
  ];

  return (
    <div className="space-y-6 animate-fadeIn max-w-6xl mx-auto pb-12">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-slate-500">
        <Link href="/dashboard" className="hover:text-orange-600">Dashboard</Link>
        <span className="mx-1.5">/</span>
        <span className="text-slate-800">Resident Experience</span>
      </nav>

      <div className="space-y-2">
        <span className="inline-block text-[10px] font-extrabold text-teal-700 bg-teal-50 border border-teal-200 uppercase tracking-widest px-2.5 py-1 rounded-full">
          Community preview
        </span>
        <h1 className="font-extrabold text-3xl text-slate-900 tracking-tight">
          Resident Experience &amp; Community
        </h1>
        <p className="text-slate-600 text-sm max-w-xl">
          Notice board, announcements and resident life in one place. Messages
          below are demo data; posts you write here stay in this browser only.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {quickLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl p-4 shadow-sm hover:border-orange-300 transition-colors"
          >
            <span className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${link.cls}`}>
              <link.icon size={18} />
            </span>
            <span className="font-bold text-sm text-slate-900">{link.label}</span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col h-[500px] overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-orange-50/60 flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600">
              <Users size={16} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">#co-living-lounge</h3>
              <p className="text-[11px] text-slate-500">General community channel (demo messages)</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 ? (
              <p className="text-center text-sm font-semibold text-slate-400 py-10">
                No messages yet. Say hello below.
              </p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className="flex gap-3 items-start hover:bg-slate-50 p-2 rounded-xl transition-colors">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-orange-400 to-violet-500 flex items-center justify-center font-bold text-xs text-white uppercase shrink-0">
                    {m.sender[0]}
                  </div>
                  <div className="min-w-0">
                    <div className="flex gap-2 items-center flex-wrap">
                      <span className="text-xs font-bold text-slate-900">{m.sender}</span>
                      <span className="text-[9px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600 font-semibold">{m.room}</span>
                      <span className="text-[9px] text-slate-400">{m.time}</span>
                    </div>
                    <p className="text-xs text-slate-700 mt-1 break-words">{m.content}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-100 bg-slate-50 flex gap-2 items-center">
            <input
              type="text"
              placeholder="Write a preview message (not sent to residents)..."
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              className="flex-1 min-w-0 p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-900 outline-none focus:border-orange-400"
              aria-label="Preview message"
            />
            <button
              type="submit"
              className="p-2.5 bg-orange-500 hover:bg-orange-600 text-white rounded-xl shrink-0"
              aria-label="Add preview message"
            >
              <Send size={14} />
            </button>
          </form>
        </div>

        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <Megaphone size={16} className="text-orange-500" /> Notice Board
            </h3>
            <div className="p-3 bg-orange-50 border border-orange-200 rounded-xl space-y-1">
              <h4 className="text-xs font-bold text-orange-800">Demo announcement</h4>
              <p className="text-[11px] text-slate-600">
                Sample notice — real announcements from your PG will appear here
                once the notice board is connected.
              </p>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <h4 className="text-xs font-bold text-slate-900">Recreation Room (demo)</h4>
              <p className="text-[11px] text-slate-600">
                Sample notice about shared spaces and house updates.
              </p>
            </div>
          </div>

          {notLive.map((item) => (
            <div key={item.title} className="bg-white p-4 rounded-2xl border border-dashed border-slate-300 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-slate-900">{item.title}</h4>
                <span className="text-[9px] font-extrabold uppercase tracking-widest bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full shrink-0">
                  Not live yet
                </span>
              </div>
              <p className="text-[11px] text-slate-600 leading-relaxed flex gap-1.5">
                <Info size={12} className="shrink-0 mt-0.5 text-slate-400" />
                {item.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
