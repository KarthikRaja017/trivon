"use client";

import React from "react";
import NotificationDeskTab from "../../../../components/food/NotificationDeskTab";
import { useAuthStore } from "../../../../store/authStore";
import { ShieldAlert } from "lucide-react";

export default function NotificationsPage() {
  const { user } = useAuthStore();
  const isAdmin = user?.role === "owner" || user?.role === "staff";

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 select-none text-center p-6 bg-white rounded-3xl border border-border shadow-sm max-w-xl mx-auto mt-10">
        <div className="w-16 h-16 bg-[#FFF1F0] text-[#FF3B30] rounded-full flex items-center justify-center shadow-inner animate-pulse">
          <ShieldAlert size={28} className="stroke-[2.5]" />
        </div>
        <h3 className="font-extrabold text-slate-900 text-lg uppercase tracking-wider">
          Staff Only
        </h3>
        <p className="text-xs text-slate-600 font-semibold max-w-sm leading-relaxed">
          The Notification Desk is for owners and staff. As a resident, your
          meal and billing updates appear on your dashboard, Food and
          Financials pages.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="space-y-1">
        <h1 className="font-extrabold text-3xl text-slate-900 tracking-tight">Notification Desk</h1>
        <p className="text-sm text-slate-600 max-w-2xl">
          Send menu, billing and house updates to residents. Push delivery
          turns on once FCM is connected for this property; WhatsApp messages
          need WhatsApp Business connected — neither is live yet, so check
          delivery status before relying on a broadcast.
        </p>
      </div>
      <NotificationDeskTab />
    </div>
  );
}
