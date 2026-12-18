"use client";

import React, { useEffect, useState } from "react";
import { Bell, X, ArrowRight } from "lucide-react";
import { useAuthStore } from "../../store/authStore";

export default function InAppNotificationToast() {
  const { user } = useAuthStore();
  const [toast, setToast] = useState<{ title: string; body: string } | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!user) return;

    let active = true;
    const listenFCM = async () => {
      try {
        const { onMessageListener } = await import("../../lib/firebase");
        while (active) {
          const payload: any = await onMessageListener();
          if (payload && active) {
            console.log("FCM: Global foreground toast received:", payload);
            const title = payload.notification?.title || "Notification Received";
            const body = payload.notification?.body || "";
            
            setToast({
              title,
              body,
            });
            setIsVisible(true);

            // Save to localStorage history stack
            const saved = localStorage.getItem("trivon_user_notifications");
            let localNotifs = saved ? JSON.parse(saved) : [];
            const newNotif = {
              id: `foreground-${Date.now()}`,
              text: title,
              subText: body,
              time: "Just Now",
              icon: "Bell",
              color: "text-[#FF6B00] bg-[#FFF3E8]",
              unread: true
            };
            localStorage.setItem("trivon_user_notifications", JSON.stringify([newNotif, ...localNotifs]));

            // Fire real-time notification synchronization event
            window.dispatchEvent(new Event("trivon-notification-received"));
          }
        }
      } catch (err) {
        console.error("FCM: Global toast listener error:", err);
      }
    };

    listenFCM();
    return () => {
      active = false;
    };
  }, [user]);

  // Auto-dismiss after 6 seconds of display
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setIsVisible(false);
        setTimeout(() => setToast(null), 350);
      }, 6000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(() => setToast(null), 350);
  };

  if (!toast) return null;

  return (
    <div
      className={`fixed top-4 right-4 z-[9999] w-full max-w-sm sm:max-w-md bg-white/95 backdrop-blur-md rounded-[20px] border border-[#FF6B00]/15 shadow-[0_10px_30px_rgba(255,107,0,0.08)] p-4 flex flex-col gap-3 transition-all duration-300 ease-out select-none text-left ${
        isVisible ? "translate-x-0 opacity-100 scale-100 animate-in fade-in slide-in-from-top-4" : "translate-x-12 opacity-0 scale-95 pointer-events-none"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 bg-[#FFF3E8] text-[#FF6B00] rounded-xl flex items-center justify-center shrink-0 shadow-inner">
          <Bell size={18} className="animate-bounce" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-black text-textPrimary text-[11px] sm:text-xs uppercase tracking-wide truncate">
            {toast.title}
          </h4>
          <p className="text-[10px] sm:text-xs text-textSecondary font-semibold mt-1 leading-relaxed">
            {toast.body}
          </p>
        </div>
        <button
          onClick={handleClose}
          className="p-1 hover:bg-hoverBg text-textSecondary rounded-lg transition-colors outline-none shrink-0"
        >
          <X size={16} />
        </button>
      </div>
      <div className="flex justify-end border-t border-border/50 pt-2.5">
        <a
          href="/dashboard/food"
          onClick={handleClose}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-[#FF6B00] hover:bg-[#C24E00] text-white rounded-xl text-[9px] font-extrabold uppercase tracking-widest transition-all outline-none shadow-[0_4px_10px_rgba(255,107,0,0.15)]"
        >
          <span>View Mess</span>
          <ArrowRight size={12} />
        </a>
      </div>
    </div>
  );
}
