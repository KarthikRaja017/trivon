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
        <h3 className="font-extrabold text-[#1A1D23] text-lg uppercase tracking-wider">
          Access Restrained
        </h3>
        <p className="text-xs text-textSecondary font-semibold max-w-sm leading-relaxed">
          Trivon Admin credentials are required to access this system. If you believe this is an error, please coordinate with your PG manager.
        </p>
      </div>
    );
  }

  return <NotificationDeskTab />;
}
