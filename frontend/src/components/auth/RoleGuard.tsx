"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "../../store/authStore";
import Forbidden from "../ui/Forbidden";

interface RoleGuardProps {
  children: React.ReactNode;
  /** When set, only these roles may view (e.g. ["superadmin"]). */
  allowedRoles?: string[];
}

// Map restricted routes to allowed roles
// Any route not listed in this dictionary is globally accessible to all authenticated users
const routePermissions: { [key: string]: ("owner" | "staff" | "resident" | "superadmin")[] } = {
  "/dashboard/residents": ["owner", "staff"],
  "/dashboard/rooms": ["owner", "staff"],
  "/dashboard/inventory": ["owner", "staff"],
  "/dashboard/staff": ["owner"],
  "/dashboard/analytics": ["owner", "staff"],
  "/dashboard/multi-pg": ["owner"],
  "/dashboard/financials": ["owner", "staff", "resident"], // Residents view own invoices, owners/staff view all
  "/dashboard/security": ["owner", "staff", "resident"],
};

export default function RoleGuard({ children, allowedRoles }: RoleGuardProps) {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const [authorized, setAuthorized] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    // 1. If not authenticated, let the Next.js middleware or auth redirect handle it
    if (!isAuthenticated()) {
      setIsChecking(false);
      setAuthorized(false);
      return;
    }

    // Wait until user profile is fully resolved in Zustand store
    if (!user) {
      setIsChecking(true);
      return;
    }

    // 2a. Explicit role allow-list (superadmin shell)
    if (allowedRoles && !allowedRoles.includes(user.role as string)) {
      setAuthorized(false);
      setIsChecking(false);
      return;
    }

    // 2. Identify if the current path requires restricted privileges
    const matchedKey = Object.keys(routePermissions).find((route) => {
      return pathname === route || pathname.startsWith(route + "/");
    });

    if (matchedKey) {
      const allowedRoles = routePermissions[matchedKey];
      if (!allowedRoles.includes(user.role)) {
        setAuthorized(false);
        setIsChecking(false);
        return;
      }
    }

    setAuthorized(true);
    setIsChecking(false);
  }, [user, pathname, isAuthenticated, router, allowedRoles]);

  // Loading spinner during hydration and authorization calculations
  if (isChecking) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] text-[#FF6B00] select-none">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-[3px] border-primary-100 border-t-primary" />
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#5B6472]">
            Authorizing session...
          </span>
        </div>
      </div>
    );
  }

  // Render the modern forbidden page if user fails role authorization check
  if (!authorized) {
    return <Forbidden />;
  }

  return <>{children}</>;
}
