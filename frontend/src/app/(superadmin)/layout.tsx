"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "../../store/authStore";
import { useLogout } from "../../hooks/useAuth";
import RoleGuard from "../../components/auth/RoleGuard";
import Logo from "../../components/ui/Logo";
import { ACCENT, type Accent } from "../../components/ui/primitives";
import { LayoutDashboard, Users, Building2, BarChart3, LogOut, ChevronDown } from "lucide-react";
import OwnerSwitcher from "../../components/layout/OwnerSwitcher";
import ViewAsBanner from "../../components/layout/ViewAsBanner";
import { clearViewAs } from "../../lib/viewAs";
import { usePGStore } from "../../store/pgStore";

/** Superadmin shell: light sidebar (nav only) + header with the
 *  profile/logout dropdown, matching the dashboard shell pattern. */
export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const logoutMutation = useLogout();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMounted(true); }, []);
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!mounted) return null;

  const menu: { name: string; icon: typeof LayoutDashboard; path: string; accent: Accent }[] = [
    { name: "Overview", icon: LayoutDashboard, path: "/superadmin", accent: "saffron" },
    { name: "Owners", icon: Users, path: "/superadmin/owners", accent: "violet" },
    { name: "Properties", icon: Building2, path: "/superadmin/properties", accent: "teal" },
    { name: "Reports", icon: BarChart3, path: "/superadmin/reports", accent: "blue" },
  ];
  const displayName = user?.name || "Super Admin";
  const initials = displayName.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase();

  return (
    <RoleGuard allowedRoles={["superadmin"]}>
      <div className="flex min-h-screen bg-background text-textPrimary">
        <aside className="fixed inset-y-0 z-30 hidden w-64 flex-col border-r border-border bg-white md:flex">
          <div className="flex h-16 items-center gap-2 border-b border-border px-5">
            <Logo href="/superadmin" />
            <span className="badge-violet">Admin</span>
          </div>
          <nav className="flex-1 space-y-1 px-3 py-5" aria-label="Superadmin">
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-textMuted">Platform</p>
            {menu.map((item) => {
              const isActive = item.path === "/superadmin" ? pathname === item.path : pathname === item.path || pathname?.startsWith(item.path + "/");
              return (
                <Link
                  key={item.name}
                  href={item.path}
                  className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 font-semibold transition-all hover:translate-x-0.5 ${
                    isActive ? "bg-primary-50 text-primary-700 shadow-sm" : "text-textSecondary hover:bg-hoverBg hover:text-textPrimary"
                  }`}
                >
                  {isActive && <span className="absolute left-0 top-[18%] bottom-[18%] w-[3px] rounded-full bg-primary" />}
                  <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${ACCENT[item.accent].bg} ${ACCENT[item.accent].text}`}>
                    <item.icon size={18} aria-hidden />
                  </span>
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col md:ml-64">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-white/90 px-4 backdrop-blur-md sm:px-6">
            <div className="flex items-center gap-3 md:hidden">
              <Logo href="/superadmin" />
              <span className="badge-violet hidden min-[560px]:inline-flex">Admin</span>
            </div>
            <p className="hidden font-display text-base font-bold md:block">Platform administration</p>

            <div className="flex items-center gap-2 sm:gap-3">
              <OwnerSwitcher compact />
            <div className="relative" ref={profileRef}>
              <button
                onClick={() => setProfileOpen((v) => !v)}
                className="group flex items-center gap-2.5 rounded-full focus:outline-none"
                aria-haspopup="menu" aria-expanded={profileOpen}
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-violet2-500 to-primary font-display text-[13px] font-bold text-white shadow-pop transition-transform group-hover:scale-105">
                  {initials}
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block max-w-[140px] truncate text-xs font-bold leading-tight">{displayName}</span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-textMuted">Platform Admin</span>
                </span>
                <ChevronDown size={14} className="text-textMuted" aria-hidden />
              </button>
              {profileOpen && (
                <div className="absolute right-0 z-50 mt-2.5 w-[240px] origin-top-right animate-popIn rounded-2xl border border-border bg-white py-2.5 shadow-pop" role="menu">
                  <div className="mb-1.5 border-b border-border/80 px-4 pb-2.5">
                    <p className="truncate text-sm font-bold">{displayName}</p>
                    {user?.email && <p className="truncate text-[11px] text-textMuted">{user.email}</p>}
                    <span className="badge-violet mt-1.5">Superadmin</span>
                  </div>
                  <button
                    onClick={() => { setProfileOpen(false); clearViewAs(); usePGStore.getState().clearPG(); logoutMutation.mutate(); }}
                    className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-xs font-bold text-error transition-colors hover:bg-rose2-50"
                  >
                    <LogOut size={16} aria-hidden /> Sign Out
                  </button>
                </div>
              )}
            </div>
            </div>
          </header>

          {/* Mobile nav */}
          <nav className="flex gap-2 overflow-x-auto border-b border-border bg-white px-4 py-2.5 md:hidden" aria-label="Superadmin mobile">
            {menu.map((item) => {
              const isActive = item.path === "/superadmin" ? pathname === item.path : pathname === item.path || pathname?.startsWith(item.path + "/");
              return (
                <Link key={item.name} href={item.path}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold ${isActive ? "bg-primary text-white shadow-primary" : "bg-hoverBg text-textSecondary"}`}>
                  <item.icon size={14} aria-hidden /> {item.name}
                </Link>
              );
            })}
          </nav>

          <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 md:p-8"><ViewAsBanner />{children}</main>
        </div>
      </div>
    </RoleGuard>
  );
}
