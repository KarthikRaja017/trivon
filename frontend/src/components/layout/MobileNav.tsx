"use client";

import React, { useEffect } from "react";
import Portal from "../ui/Portal";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  X,
  LayoutDashboard,
  Utensils,
  IndianRupee,
  Wrench,
  Users,
  Bed,
  Package,
  Shield,
  UserCheck,
  BarChart3,
  Building2,
  Settings,
  LucideIcon,
  Bell,
  User,
} from "lucide-react";
import { useSidebarStore } from "../../store/sidebarStore";
import { useAuthStore } from "../../store/authStore";
import { useViewAs } from "../../lib/viewAs";
import Logo from "../ui/Logo";
import { ACCENT, type Accent } from "../ui/primitives";

interface MobileNavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  accent?: Accent;
}

function MobileNavItem({ href, icon: Icon, label, onClick, accent = "saffron" }: MobileNavItemProps) {
  const pathname = usePathname();
  const isActive = pathname === href || (href !== "/dashboard" && pathname.startsWith(href));

  return (
    <Link
      href={href}
      onClick={onClick}
      className={`flex items-center rounded-xl py-3 px-4 transition-colors relative ${
        isActive
          ? "bg-primary-50 text-primary-700 font-bold"
          : "text-textSecondary hover:bg-hoverBg hover:text-textPrimary"
      }`}
    >
      {isActive && (
        <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-primary rounded-full" />
      )}
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${ACCENT[accent].bg} ${ACCENT[accent].text}`}>
        <Icon className="shrink-0" size={18} />
      </span>
      <span className="ml-3.5 text-[15px] font-medium tracking-wide">
        {label}
      </span>
    </Link>
  );
}

export default function MobileNav() {
  const { isMobileOpen, setMobileOpen } = useSidebarStore();
  const pathname = usePathname();
  const { user } = useAuthStore();
  const viewAs = useViewAs();
  // Support mode: show the owner's exact menu.
  const role = user?.role === "superadmin" && viewAs ? "owner" : user?.role || "resident";

  const isResident = user?.role === "resident";

  const settingsHref = isResident ? "/dashboard/profile" : "/dashboard/settings";
  const settingsLabel = isResident ? "My Profile" : "Settings";
  const settingsIcon = isResident ? User : Settings;

  // Close drawer automatically upon route changes
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  // Lock document scroll when drawer is active
  useEffect(() => {
    if (isMobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileOpen]);

  const rawGroups = [
    {
      title: "Overview",
      items: [
        { href: "/dashboard", icon: LayoutDashboard, label: "Dashboard", accent: "saffron" as Accent, roles: ["owner", "staff", "resident"] }
      ]
    },
    {
      title: "Management",
      items: [
        { href: "/dashboard/food", icon: Utensils, label: "Food", accent: "amber" as Accent, roles: ["owner", "staff", "resident"] },
        { href: "/dashboard/financials", icon: IndianRupee, label: "Financials", accent: "green" as Accent, roles: ["owner", "staff", "resident"] },
        { href: "/dashboard/maintenance", icon: Wrench, label: "Maintenance", accent: "blue" as Accent, roles: ["owner", "staff", "resident"] },
        { href: "/dashboard/residents", icon: Users, label: "Residents", accent: "violet" as Accent, roles: ["owner", "staff"] },
        { href: "/dashboard/rooms", icon: Bed, label: "Rooms & Beds", accent: "blue" as Accent, roles: ["owner", "staff"] }
      ]
    },
    {
      title: "Operations",
      items: [
        { href: "/dashboard/inventory", icon: Package, label: "Inventory", accent: "teal" as Accent, roles: ["owner", "staff"] },
        { href: "/dashboard/notifications", icon: Bell, label: "Notification Desk", accent: "amber" as Accent, roles: ["owner", "staff"] },
        // { href: "/dashboard/security", icon: Shield, label: "Security", roles: ["owner", "staff", "resident"] },
        { href: "/dashboard/staff", icon: UserCheck, label: "Staff", accent: "rose" as Accent, roles: ["owner"] }
      ]
    },
    {
      title: "Insights",
      items: [
        { href: "/dashboard/analytics", icon: BarChart3, label: "Analytics", accent: "violet" as Accent, roles: ["owner", "staff"] },
        { href: "/dashboard/multi-pg", icon: Building2, label: "Multi-PG", accent: "green" as Accent, roles: ["owner"] }
      ]
    }
  ];

  // Filter groups and items depending on active authenticated user roles
  const navigationGroups = rawGroups
    .map(group => ({
      ...group,
      items: group.items.filter(item => item.roles.includes(role))
    }))
    .filter(group => group.items.length > 0);


  return (
    <Portal>
    <div className={`fixed inset-0 z-50 ${isMobileOpen ? "pointer-events-auto" : "pointer-events-none"}`}>
      
      {/* Backdrop overlay panel */}
      <div
        onClick={() => setMobileOpen(false)}
        className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${
          isMobileOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Slide-out navigation drawer */}
      <div
        className={`absolute left-0 top-0 h-full w-[280px] bg-white shadow-xl flex flex-col transition-transform duration-300 ease-in-out select-none`}
        style={{
          transform: isMobileOpen ? "translateX(0)" : "translateX(-100%)",
        }}
      >
        {/* Header brand logo and close buttons */}
        <div className="flex items-center justify-between h-16 border-b border-border px-5">
          <Logo href="/dashboard" />

          <button
            onClick={() => setMobileOpen(false)}
            className="p-2 hover:bg-hoverBg text-textSecondary hover:text-textPrimary rounded-xl transition-colors outline-none"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        {/* Dynamic navigation links groups */}
        <div className="flex-1 overflow-y-auto px-2 py-4 space-y-5">
          {navigationGroups.map((group, groupIdx) => (
            <div key={groupIdx}>
              <h5 className="px-4 mb-2 text-[10px] font-bold text-textMuted uppercase tracking-widest leading-none">
                {group.title}
              </h5>
              <div className="space-y-1">
                {group.items.map((item, idx) => (
                  <MobileNavItem
                    key={idx}
                    href={item.href}
                    icon={item.icon}
                    label={item.label}
                      accent={item.accent}
                    onClick={() => setMobileOpen(false)}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Mobile settings navigation footer */}
        <div className="border-t border-border p-3 space-y-1 bg-white">
          {isResident && user?.profile_photo ? (
            <Link
              href={settingsHref}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center rounded-xl py-3 px-4 transition-colors relative ${
                pathname === settingsHref || pathname.startsWith(settingsHref)
                  ? "bg-primary-50 text-primary-700 font-bold"
                  : "text-textSecondary hover:bg-hoverBg hover:text-textPrimary"
              }`}
            >
              {(pathname === settingsHref || pathname.startsWith(settingsHref)) && (
                <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-primary rounded-full" />
              )}
              <img
                src={user.profile_photo}
                alt={user.name}
                className="w-5 h-5 rounded-full object-cover border border-primary/20 shadow-sm shrink-0"
              />
              <span className="ml-3.5 text-[15px] font-medium tracking-wide">
                {settingsLabel}
              </span>
            </Link>
          ) : (
            <MobileNavItem
              href={settingsHref}
              icon={settingsIcon}
              label={settingsLabel}
              onClick={() => setMobileOpen(false)}
            />
          )}
        </div>

      </div>

    </div>
    </Portal>
  );
}
