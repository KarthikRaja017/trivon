"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "../../store/authStore";
import RoleGuard from "../../components/auth/RoleGuard";
import { LayoutDashboard, Users, Building2, Ticket, Settings, LogOut } from "lucide-react";

export default function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuthStore();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const menu = [
    { name: "Overview", icon: LayoutDashboard, path: "/superadmin" },
    { name: "Owners", icon: Users, path: "/superadmin/owners" },
    { name: "Properties", icon: Building2, path: "/superadmin/properties" },
  ];

  return (
    <RoleGuard allowedRoles={["superadmin"]}>
      <div className="min-h-screen bg-[#F8F9FC] text-textPrimary flex select-none">
        {/* Sidebar */}
        <aside className="w-64 bg-white border-r border-border/80 flex flex-col fixed inset-y-0 z-10">
          <div className="p-6">
            <h1 className="text-xl font-black text-textPrimary tracking-tight flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-sm text-white">T</span>
              TRIVON <span className="text-primary text-xs uppercase tracking-widest font-bold ml-1">Admin</span>
            </h1>
          </div>
          
          <nav className="flex-1 px-4 py-6 space-y-2">
            {menu.map((item) => {
              const isActive = pathname === item.path || pathname?.startsWith(item.path + "/");
              return (
                <Link
                  key={item.name}
                  href={item.path}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl font-semibold transition-colors ${
                    isActive ? "bg-primary/10 text-primary" : "hover:bg-hoverBg text-textSecondary hover:text-textPrimary"
                  }`}
                >
                  <item.icon size={18} className={isActive ? "stroke-[2.5]" : "stroke-2"} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
          
          <div className="p-4 border-t border-border/80">
            <div className="flex items-center gap-3 px-4 py-3 mb-2">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-xs font-bold text-white">
                SA
              </div>
              <div>
                <p className="text-sm font-bold text-textPrimary">{user?.name || "Super Admin"}</p>
                <p className="text-[10px] uppercase tracking-widest font-bold text-textMuted">Platform Admin</p>
              </div>
            </div>
            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-semibold text-error hover:bg-error/10 transition-colors outline-none"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 ml-64 p-8 max-w-[1400px]">
          {children}
        </main>
      </div>
    </RoleGuard>
  );
}
