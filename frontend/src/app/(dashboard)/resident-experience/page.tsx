"use client";

import React, { useState } from "react";
import { Users, Megaphone, Send, Smile } from "lucide-react";

export default function ResidentExperiencePage() {
  const [messages, setMessages] = useState([
    { id: "msg-1", sender: "Aarav Sharma", room: "Room 102", content: "Hey guys, is the water geyser in Wing A working? Hot water isn't coming.", time: "05:12 PM" },
    { id: "msg-2", sender: "Diya Patel", room: "Room 105", content: "Yes Aarav, it is working for me. Check if the switch is turned on outside.", time: "05:15 PM" },
    { id: "msg-3", sender: "Kabir Mehta", room: "Room 204", content: "Is anyone up for a game of Table Tennis in the recreation room tonight around 9?", time: "05:22 PM" }
  ]);

  const [inputVal, setInputVal] = useState("");

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal) return;

    const newMsg = {
      id: `msg-${Date.now()}`,
      sender: "Property Manager",
      room: "Staff",
      content: inputVal,
      time: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })
    };

    setMessages([...messages, newMsg]);
    setInputVal("");
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="space-y-2">
        <span className="text-xs font-semibold text-accent uppercase tracking-wider">
          Module 4
        </span>
        <h1 className="font-heading font-extrabold text-3xl text-white tracking-tight">
          Resident Experience & Community
        </h1>
        <p className="text-trivonNavy-300 text-sm max-w-xl">
          Coordinate community announcements, manage co-living group message channels, and host virtual resident engagement meetups.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left pane: Community Message Board */}
        <div className="lg:col-span-2 glass-card rounded-2xl border border-white/5 flex flex-col h-[500px] overflow-hidden">
          {/* Header */}
          <div className="p-4 border-b border-white/5 bg-white/5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center text-accent">
                <Users size={16} />
              </div>
              <div>
                <h3 className="font-heading font-bold text-white text-sm">#co-living-lounge</h3>
                <p className="text-[10px] text-trivonNavy-400">General community chit-chat channel</p>
              </div>
            </div>
          </div>

          {/* Message List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.map((m) => (
              <div key={m.id} className="flex gap-3 items-start hover:bg-white/5 p-2 rounded-lg transition-colors">
                <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center font-bold text-xs text-white uppercase shrink-0">
                  {m.sender[0]}
                </div>
                <div>
                  <div className="flex gap-2 items-center">
                    <span className="text-xs font-bold text-white">{m.sender}</span>
                    <span className="text-[9px] bg-white/5 px-1.5 py-0.5 rounded text-trivonNavy-300 font-semibold">{m.room}</span>
                    <span className="text-[9px] text-trivonNavy-400">{m.time}</span>
                  </div>
                  <p className="text-xs text-trivonNavy-200 mt-1">{m.content}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Form */}
          <form onSubmit={handleSendMessage} className="p-4 border-t border-white/5 bg-white/5 flex gap-2 items-center">
            <input
              type="text"
              placeholder="Send message to channel..."
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              className="flex-1 p-2.5 glass-input text-xs"
            />
            <button
              type="submit"
              className="p-2.5 bg-accent hover:bg-accent/90 text-white rounded-lg transition-colors shrink-0"
            >
              <Send size={14} />
            </button>
          </form>
        </div>

        {/* Right pane: Announcement cards */}
        <div className="space-y-6">
          <div className="glass-card p-6 rounded-2xl border border-white/5 space-y-4">
            <h3 className="font-heading font-bold text-base text-white flex items-center gap-2">
              <Megaphone size={16} className="text-accent" />
              Co-Living Announcements
            </h3>
            
            <div className="space-y-4 pt-2">
              <div className="p-3 bg-accent/5 border border-accent/10 rounded-xl space-y-1">
                <h4 className="text-xs font-bold text-accent">Sunday Biometric Audit</h4>
                <p className="text-[10px] text-trivonNavy-300">
                  Please verify your thumbprints with security on Sunday evening between 5 PM and 8 PM.
                </p>
                <p className="text-[9px] text-trivonNavy-400 pt-1 font-bold">18-May-2026</p>
              </div>

              <div className="p-3 bg-white/5 border border-white/5 rounded-xl space-y-1">
                <h4 className="text-xs font-bold text-white">Recreation Room Updates</h4>
                <p className="text-[10px] text-trivonNavy-300">
                  We've added a new Carrom board and refreshed Board games in the lounge room. Enjoy!
                </p>
                <p className="text-[9px] text-trivonNavy-400 pt-1 font-bold">15-May-2026</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
