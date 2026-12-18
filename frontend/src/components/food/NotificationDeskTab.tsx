// File: d:/orynez/frontend/src/components/food/NotificationDeskTab.tsx
"use client";

import React, { useState, useEffect } from "react";
import { Loader2, Save, CheckCircle2, Bell, Clock, Send, ShieldAlert, Sparkles, History, User, Users } from "lucide-react";
import api from "../../lib/axios";
import { useAuthStore } from "../../store/authStore";
import { useQuery } from "@tanstack/react-query";

interface NotificationLog {
  id: string;
  title: string;
  body: string;
  target_type: string;
  target_value?: string;
  timestamp: string;
  status: string;
}

export default function NotificationDeskTab() {
  const { user } = useAuthStore();

  // Daily scheduler clock timing state
  const [notificationTime, setNotificationTime] = useState("21:00");
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifSuccess, setNotifSuccess] = useState(false);

  // Custom broadcast composer state
  const [customTitle, setCustomTitle] = useState("");
  const [customBody, setCustomBody] = useState("");
  const [targetType, setTargetType] = useState("all"); // all, resident, room
  const [targetValue, setTargetValue] = useState(""); // user id or room number
  const [broadcastLoading, setBroadcastLoading] = useState(false);
  const [broadcastSuccess, setBroadcastSuccess] = useState(false);

  // Recent local activity logs (stored locally to display sent notifications dynamically)
  const [logs, setLogs] = useState<NotificationLog[]>([
    {
      id: "1",
      title: "Tomorrow's Menu RSVP Out! 🍽️",
      body: "🌅 Breakfast: Onion Uthappam · ☀️ Lunch: Rice & Moor Kuzhambu. Claim your dining tokens!",
      target_type: "all",
      timestamp: "Today, 09:00 PM (Scheduled)",
      status: "sent"
    },
    {
      id: "2",
      title: "Biometric Audit Alert 🔐",
      body: "Weekly biometric and facial recognition audit starts tonight at 9:30 PM. Please present at main gate.",
      target_type: "all",
      timestamp: "Yesterday, 08:15 PM",
      status: "sent"
    }
  ]);

  // Load active residents dynamically
  const { data: residentsList } = useQuery({
    queryKey: ["activeResidents"],
    queryFn: async () => {
      const res = await api.get("/food/resident-plans");
      return res.data?.data || [];
    },
    enabled: user?.role === "owner" || user?.role === "staff"
  });

  // Fetch current PG notification schedule timing on mount
  useEffect(() => {
    const fetchNotifSettings = async () => {
      try {
        const res = await api.get("/food/settings/notification");
        if (res.data?.data?.menu_notification_time) {
          setNotificationTime(res.data.data.menu_notification_time);
        }
      } catch (err) {
        console.error("Failed to load settings", err);
      }
    };
    fetchNotifSettings();
  }, []);

  const handleSaveNotif = async () => {
    setNotifLoading(true);
    setNotifSuccess(false);
    try {
      await api.post("/food/settings/notification", {
        menu_notification_time: notificationTime,
      });
      setNotifSuccess(true);
      setTimeout(() => setNotifSuccess(false), 2000);
    } catch (err) {
      console.error("Failed to save schedule settings", err);
    } finally {
      setNotifLoading(false);
    }
  };

  const handleSendCustomPush = async () => {
    if (!customTitle.trim() || !customBody.trim()) {
      alert("Both Title and Body are required!");
      return;
    }
    if (targetType !== "all" && !targetValue.trim()) {
      alert("Please specify the target recipient!");
      return;
    }

    setBroadcastLoading(true);
    setBroadcastSuccess(false);
    try {
      const res = await api.post("/food/notifications/send-custom", {
        title: customTitle,
        body: customBody,
        target_type: targetType,
        target_value: targetValue,
      });
      if (res.data?.success) {
        setBroadcastSuccess(true);
        // Append sent push dynamically to recent dispatches feed
        const newLog: NotificationLog = {
          id: Date.now().toString(),
          title: customTitle,
          body: customBody,
          target_type: targetType,
          target_value: targetType === "resident" 
            ? residentsList?.find((r: any) => (r.resident_id || r.id) === targetValue)?.resident_name || "Resident" 
            : targetValue,
          timestamp: "Just Now",
          status: "sent"
        };
        setLogs(prev => [newLog, ...prev]);

        setCustomTitle("");
        setCustomBody("");
        setTargetValue("");
        setTimeout(() => setBroadcastSuccess(false), 3000);
      }
    } catch (err: any) {
      console.error("Failed to send push", err);
      alert(err?.response?.data?.message || "Failed to dispatch custom alert");
    } finally {
      setBroadcastLoading(false);
    }
  };

  // Quick dispatch templates
  const templates = [
    {
      label: "Curfew Warning ⚠️",
      title: "PG Curfew Closing Warning ⚠️",
      body: "Attention Residents: The main gate curfews will close tonight at exactly 10:30 PM. Please return on time."
    },
    {
      label: "Rent Due Alert 💸",
      title: "Monthly Rent Invoices Out! 💸",
      body: "Dear Resident, this month's rent invoices are now uploaded on your financial dashboard. Please clear dues by 5th."
    },
    {
      label: "Biometric Audit 🔐",
      title: "Biometric Portal Registry Audit 🔐",
      body: "Mess biometric fingerprint logs will undergo a system audit today between 3 PM to 5 PM. Curfews are bypassed."
    },
    {
      label: "Mess Timing Change 🍽️",
      title: "Mess Timings Rescheduled tonight 🍽️",
      body: "Notice: Due to holiday, dinner tonight is rescheduled to be served from 7:00 PM to 8:30 PM only. Please RSVP early."
    }
  ];

  const handleApplyTemplate = (t: typeof templates[0]) => {
    setCustomTitle(t.title);
    setCustomBody(t.body);
  };

  const formatTime = (timeStr: string) => {
    if (!timeStr) return "";
    try {
      const parts = timeStr.split(":");
      const hours = parseInt(parts[0], 10);
      const minutes = parts[1];
      const ampm = hours >= 12 ? "PM" : "AM";
      const displayHours = hours % 12 || 12;
      return `${displayHours}:${minutes} ${ampm}`;
    } catch (e) {
      return timeStr;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* ── Top Header Section ── */}
      <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.01)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-[#FFF3E8] text-[#FF6B00] rounded-2xl flex items-center justify-center shadow-sm">
            <Bell size={22} className="stroke-[2.5]" />
          </div>
          <div>
            <h3 className="font-black text-textPrimary text-lg">Trivon PG Notification Desk</h3>
            <p className="text-xs text-textMuted font-bold uppercase tracking-widest mt-0.5">
              Admin console for push notifications, dynamic scheduling, and targeted alerts
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* ── LEFT COLUMN: Timing & Composer ── */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Card 1: Daily RSVP Broadcast clock timing */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-[#FFF3E8] text-[#FF6B00] rounded-xl flex items-center justify-center">
                <Clock size={18} />
              </div>
              <div>
                <h4 className="font-black text-textPrimary text-sm sm:text-base">Daily RSVP Scheduler</h4>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
                  Set the timing for tomorrow's Breakfast & Lunch menu automated alert
                </p>
              </div>
            </div>

            <div className="bg-[#FFF3E8]/60 border border-[#FF6B00]/10 rounded-2xl p-4 flex items-start gap-3 mb-6">
              <Sparkles size={16} className="text-[#FF6B00] mt-0.5 shrink-0 animate-pulse" />
              <div className="text-left">
                <h5 className="font-extrabold text-[11px] text-[#FF6B00] uppercase tracking-widest">Resilient 1-Minute Polling</h5>
                <p className="text-[10px] text-textSecondary font-medium mt-1 leading-normal">
                  Our upgraded background cron checker polls every 1 minute! Setting your time to any minute will trigger and broadcast the menu RSVP alerts to all active opted-in residents instantly.
                </p>
              </div>
            </div>

            <div className="flex gap-3">
              <input
                type="time"
                value={notificationTime}
                onChange={(e) => setNotificationTime(e.target.value)}
                className="bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary font-mono font-bold outline-none focus:border-[#FF6B00] focus:ring-1 focus:ring-[#FF6B00]/20 transition-all w-full max-w-[150px]"
              />
              <button
                onClick={handleSaveNotif}
                disabled={notifLoading}
                className="flex items-center gap-2 px-6 py-2.5 bg-[#FF6B00] hover:bg-[#C24E00] text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-50 shadow-[0_4px_15px_rgba(255,107,0,0.2)]"
              >
                {notifLoading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : notifSuccess ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <Save size={14} />
                )}
                {notifLoading ? "Saving..." : notifSuccess ? "Saved!" : "Set Timing"}
              </button>
            </div>
            <p className="text-[10px] text-textMuted font-medium mt-2">
              Currently set to push tomorrow's menu alert at <strong className="text-textSecondary">{formatTime(notificationTime)}</strong>.
            </p>
          </div>

          {/* Card 2: Custom push broadcast Composer */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 bg-[#FFF3E8] text-[#FF6B00] rounded-xl flex items-center justify-center">
                <Send size={18} />
              </div>
              <div>
                <h4 className="font-black text-textPrimary text-sm sm:text-base">Custom FCM Push Composer</h4>
                <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
                  Compose and dispatch custom alerts to targeted recipients in real-time
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                    Recipient Target
                  </label>
                  <select
                    value={targetType}
                    onChange={(e) => {
                      setTargetType(e.target.value);
                      setTargetValue("");
                    }}
                    className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary font-semibold outline-none focus:border-[#FF6B00] transition-colors"
                  >
                    <option value="all">Broadcast to All Residents</option>
                    <option value="room">Specific Room Number</option>
                    <option value="resident">Specific Resident</option>
                  </select>
                </div>

                {targetType === "room" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                      Room Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 204"
                      value={targetValue}
                      onChange={(e) => setTargetValue(e.target.value)}
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary outline-none focus:border-[#FF6B00] transition-colors font-bold"
                    />
                  </div>
                )}

                {targetType === "resident" && (
                  <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                      Select Resident
                    </label>
                    <select
                      value={targetValue}
                      onChange={(e) => setTargetValue(e.target.value)}
                      className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary font-semibold outline-none focus:border-[#FF6B00] transition-colors"
                    >
                      <option value="">-- Choose Resident --</option>
                      {residentsList?.map((res: any) => (
                        <option key={res.resident_id || res.id} value={res.resident_id || res.id}>
                          {res.resident_name || res.name || `Resident (ID: ${res.resident_id})`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                  Push Alert Title
                </label>
                <input
                  type="text"
                  placeholder="e.g. Curfew Warning ⚠️"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary outline-none focus:border-[#FF6B00] transition-colors font-semibold"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                  Push Alert Body Message
                </label>
                <textarea
                  placeholder="Write your custom alert message here..."
                  rows={3}
                  value={customBody}
                  onChange={(e) => setCustomBody(e.target.value)}
                  className="w-full bg-[#FFFDFB] border border-border/80 px-3 py-2.5 rounded-xl text-xs text-textPrimary outline-none focus:border-[#FF6B00] transition-colors resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  onClick={handleSendCustomPush}
                  disabled={broadcastLoading}
                  className="flex items-center gap-2 px-6 py-2.5 bg-[#FF6B00] hover:bg-[#C24E00] text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-50 shadow-[0_4px_15px_rgba(255,107,0,0.2)]"
                >
                  {broadcastLoading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : broadcastSuccess ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <Send size={14} />
                  )}
                  {broadcastLoading ? "Sending..." : broadcastSuccess ? "Alert Dispatched!" : "Send Notification"}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── RIGHT COLUMN: Quick Templates & History Logs ── */}
        <div className="space-y-6">
          
          {/* Card 3: Quick Alert templates */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-[#FFF3E8] text-[#FF6B00] rounded-xl flex items-center justify-center">
                <ShieldAlert size={18} />
              </div>
              <div>
                <h4 className="font-black text-textPrimary text-sm">Quick Alert Templates</h4>
                <p className="text-[9px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
                  Click to pre-fill composer details
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {templates.map((t, idx) => (
                <button
                  key={idx}
                  onClick={() => handleApplyTemplate(t)}
                  className="w-full text-left bg-[#FFFDFB] hover:bg-[#FFF3E8]/40 border border-border/60 hover:border-[#FF6B00]/30 p-3 rounded-xl transition-all outline-none group"
                >
                  <p className="font-extrabold text-[10px] text-[#FF6B00] uppercase tracking-wider group-hover:translate-x-0.5 transition-transform">
                    {t.label}
                  </p>
                  <p className="text-[10px] text-textSecondary font-semibold mt-1 truncate">
                    {t.body}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Card 4: Historical sent logs activity feed */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)]">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-[#FFF3E8] text-[#FF6B00] rounded-xl flex items-center justify-center">
                <History size={18} />
              </div>
              <div>
                <h4 className="font-black text-textPrimary text-sm">Recent Dispatches</h4>
                <p className="text-[9px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
                  FCM broadcast activity history logs
                </p>
              </div>
            </div>

            <div className="space-y-3 max-h-[280px] overflow-y-auto pr-1">
              {logs.map((log) => (
                <div key={log.id} className="border-b border-border/60 pb-3 last:border-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <h6 className="font-extrabold text-[10px] text-textPrimary uppercase tracking-wide truncate">
                      {log.title}
                    </h6>
                    <span className="inline-flex items-center justify-center text-[8px] font-black uppercase tracking-wider px-2 py-0.5 bg-[#E6F7EC] text-[#16A34A] rounded-full">
                      {log.status}
                    </span>
                  </div>
                  <p className="text-[10px] text-textSecondary font-medium mt-1 leading-normal">
                    {log.body}
                  </p>
                  <div className="flex items-center justify-between text-[8px] font-bold text-textMuted uppercase tracking-widest mt-1.5">
                    <span>Target: {log.target_type} {log.target_value && `(${log.target_value})`}</span>
                    <span>{log.timestamp}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}
