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
import { Illustration } from "../../components/illustrations/Illustrations";
import LoadingSpinner from "../../components/ui/LoadingSpinner";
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
        <LoadingSpinner size="lg" />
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
                <Illustration name="portfolio" className="mb-4 w-56 max-w-full" />
                <h2 className="mb-3 font-display text-2xl font-bold tracking-tight text-textPrimary">
                  {currentPG ? "Property Under Review" : "No Active Properties"}
                </h2>
                <p className="text-textSecondary font-medium leading-relaxed mb-8">
                  {currentPG 
                    ? `Your property "${currentPG.name}" has been sent to the Super Admin for approval. You will gain full access to the dashboard once it goes live.` 
                    : "You haven't created any properties yet, or you haven't selected an active one."}
                </p>
                <Link 
                  href="/dashboard/settings?tab=portfolio"
                  className="btn-primary btn-lg"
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

