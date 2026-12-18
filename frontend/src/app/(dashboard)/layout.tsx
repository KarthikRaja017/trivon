"use client";

import React, { useEffect, useState } from "react";
import Sidebar from "../../components/layout/Sidebar";
import Header from "../../components/layout/Header";
import MobileNav from "../../components/layout/MobileNav";
import RoleGuard from "../../components/auth/RoleGuard";
import { useSidebarStore } from "../../store/sidebarStore";
import InAppNotificationToast from "../../components/layout/InAppNotificationToast";
import { usePGStore } from "../../store/pgStore";
import { useAuthStore } from "../../store/authStore";
import { usePathname } from "next/navigation";
import { Clock, AlertCircle } from "lucide-react";
import Link from "next/link";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isCollapsed } = useSidebarStore();
  const { currentPG } = usePGStore();
  const { user } = useAuthStore();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  const isOwner = user?.role === "owner";
  const isSettingsPage = pathname?.includes("/dashboard/settings");

  // Sync client-side mounts to avoid layout mismatches during hydration
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      
      {/* Global In-App FCM notifications toast banner */}
      <InAppNotificationToast />
      
      {/* Navigation and layout headers */}
      <Sidebar />
      <Header />
      <MobileNav />


      {/* Main Content layout container */}
      <main
        className="transition-all duration-250 ease-in-out pt-16 min-h-screen flex flex-col"
        style={{
          marginLeft: typeof window !== "undefined" && window.innerWidth >= 768
            ? (isCollapsed ? "72px" : "260px")
            : "0px"
        }}
      >
        <div className="flex-1 p-6 md:p-8 max-w-[1400px] w-full mx-auto">
          <RoleGuard>
            {isOwner && (!currentPG || currentPG.approval_status === "pending_approval") && !isSettingsPage ? (
              <div className="min-h-[60vh] flex flex-col items-center justify-center text-center max-w-md mx-auto animate-fadeIn select-none">
                <div className="w-20 h-20 bg-[#FFF8ED] rounded-full flex items-center justify-center mb-6 shadow-sm border border-orange-100">
                  {currentPG ? <Clock size={32} className="text-[#FFB800]" /> : <AlertCircle size={32} className="text-orange-500" />}
                </div>
                <h2 className="text-2xl font-black text-textPrimary tracking-tight mb-3">
                  {currentPG ? "Property Under Review" : "No Active Properties"}
                </h2>
                <p className="text-textSecondary font-medium leading-relaxed mb-8">
                  {currentPG 
                    ? `Your property "${currentPG.name}" has been sent to the Super Admin for approval. You will gain full access to the dashboard once it goes live.` 
                    : "You haven't created any properties yet, or you haven't selected an active one."}
                </p>
                <Link 
                  href="/dashboard/settings?tab=portfolio"
                  className="bg-primary hover:bg-primary/90 text-white px-6 py-3 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  Manage Portfolio
                </Link>
              </div>
            ) : (
              children
            )}
          </RoleGuard>
        </div>
      </main>

    </div>
  );
}

