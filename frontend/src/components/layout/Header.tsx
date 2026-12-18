"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronRight,
  Search,
  Bell,
  Building2,
  ChevronDown,
  Menu,
  User,
  Settings,
  HelpCircle,
  LogOut,
  Home,
  AlertTriangle,
  UtensilsCrossed,
  IndianRupee
} from "lucide-react";

import { useSidebarStore } from "../../store/sidebarStore";
import { useAuth } from "../../hooks/useAuth";
import { usePG } from "../../hooks/usePG";
import { usePGStore } from "../../store/pgStore";
import { useResidentById } from "../../hooks/residents/useResidentById";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../../lib/axios";
import OwnerSwitcher from "./OwnerSwitcher";
import { useViewAs, clearViewAs } from "../../lib/viewAs";
import { BarChart3, ShieldCheck } from "lucide-react";

export default function Header() {
  const pathname = usePathname();
  const { isCollapsed, setMobileOpen } = useSidebarStore();
  const { user, logout, pgProperty } = useAuth();

  const { properties, selectProperty } = usePG();
  const currentPG = usePGStore((state) => state.currentPG);
  const setPG = usePGStore((state) => state.setPG);
  const clearPG = usePGStore((state) => state.clearPG);
  const queryClient = useQueryClient();

  const isResident = user?.role === "resident";
  const isSuperAdmin = user?.role === "superadmin";
  const viewAs = useViewAs();
  const isViewingAs = isSuperAdmin && !!viewAs;

  // In support mode usePG stays disabled (it is owner-only), so load the
  // viewed owner's portfolio here — the X-View-As-Owner header scopes
  // /portfolio to that owner — and auto-select their first property.
  const viewAsPortfolio = useQuery({
    queryKey: ["view-as-portfolio", viewAs?.id],
    queryFn: async () => {
      const res = await api.get("/portfolio");
      const data = res.data?.data ?? res.data;
      return (Array.isArray(data) ? data : []) as typeof properties;
    },
    enabled: isViewingAs,
    staleTime: 30 * 1000,
  });
  const selectorProperties = isViewingAs ? (viewAsPortfolio.data ?? []) : properties;

  useEffect(() => {
    if (!isViewingAs || !viewAsPortfolio.data) return;
    const list = viewAsPortfolio.data;
    if (list.length === 0) { if (currentPG) clearPG(); return; }
    if (!currentPG || !list.some((pg) => pg.id === currentPG.id)) setPG(list[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isViewingAs, viewAsPortfolio.data]);

  const currentPGName = isResident 
    ? (pgProperty?.name || "Your PG") 
    : (currentPG ? currentPG.name : "Select PG Property");

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [pgDropdownOpen, setPgDropdownOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const pgDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(event.target as Node)) {
        setProfileOpen(false);
      }
      if (pgDropdownRef.current && !pgDropdownRef.current.contains(event.target as Node)) {
        setPgDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Format Path Name into nice readable Breadcrumbs
  const buildBreadcrumbs = () => {
    const segments = pathname.split("/").filter(Boolean);
    const crumbs = [];

    // Add Home / Dashboard root
    crumbs.push({ label: "Home", href: "/dashboard" });

    let runningPath = "";
    segments.forEach((segment, index) => {
      // Skip the word 'dashboard' in path segments list since 'Home' stands for it
      if (segment.toLowerCase() === "dashboard") return;

      runningPath += `/dashboard/${segment}`;
      
      // Capitalize and format text segments nicely
      const label = segment
        .replace(/-/g, " ")
        .replace(/\b\w/g, (char) => char.toUpperCase());

      crumbs.push({ label, href: runningPath });
    });

    return crumbs;
  };

  const crumbs = buildBreadcrumbs();

  const [notifications, setNotifications] = useState<any[]>([]);

  // Notifications come only from real push events stored by the FCM toast;
  // never seed placeholder/mock entries.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = localStorage.getItem("trivon_user_notifications");
      const parsed = saved ? JSON.parse(saved) : [];
      const real = Array.isArray(parsed)
        ? parsed.filter((n: any) => n && typeof n.id === "string" && !n.id.startsWith("mock-") && !/^res-[0-9]+$/.test(n.id))
        : [];
      setNotifications(real);
    } catch {
      setNotifications([]);
    }
  }, [user]);

  // Listen to foreground notifications
  useEffect(() => {
    const handleNotifUpdate = () => {
      const saved = localStorage.getItem("trivon_user_notifications");
      if (saved) {
        setNotifications(JSON.parse(saved));
      }
    };
    window.addEventListener("trivon-notification-received", handleNotifUpdate);
    return () => window.removeEventListener("trivon-notification-received", handleNotifUpdate);
  }, []);

  // Intercept query parameters to display push notifications in dropdown
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const shouldOpen = params.get("openNotifications") === "true";
    const title = params.get("title");
    const body = params.get("body");

    if (shouldOpen) {
      setNotifOpen(true);
      
      if (title && body) {
        const saved = localStorage.getItem("trivon_user_notifications");
        let localNotifs = saved ? JSON.parse(saved) : [];
        
        const exists = localNotifs.some((n: any) => n.text === title && n.subText === body);
        if (!exists) {
          const newNotif = {
            id: `push-${Date.now()}`,
            text: title,
            subText: body,
            time: "Just Now",
            icon: "Bell",
            color: "text-[#FF6B00] bg-[#FFF3E8]",
            unread: true
          };
          const updated = [newNotif, ...localNotifs];
          localStorage.setItem("trivon_user_notifications", JSON.stringify(updated));
          setNotifications(updated);
        }
      }

      // Clean browser address bar
      const newUrl = window.location.pathname;
      window.history.replaceState({}, "", newUrl);
    }
  }, [pathname]);

  const unreadCount = notifications.filter((n: any) => n.unread).length;

  const markAllRead = () => {
    const updated = notifications.map((n: any) => ({ ...n, unread: false }));
    localStorage.setItem("trivon_user_notifications", JSON.stringify(updated));
    setNotifications(updated);
  };

  const getIconComponent = (iconName: any) => {
    if (typeof iconName !== "string") return iconName || Bell;
    switch (iconName) {
      case "IndianRupee":
        return IndianRupee;
      case "AlertTriangle":
        return AlertTriangle;
      case "UtensilsCrossed":
        return UtensilsCrossed;
      case "Bell":
      default:
        return Bell;
    }
  };

  // Resolve user visual markers
  const displayName = user?.name || "Account";
  const initials = displayName
    .split(" ")
    .map((n) => n[0])
    .join("")
    .substring(0, 2)
    .toUpperCase();
  const roleLabel = isViewingAs
    ? "Support mode"
    : user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : "Member";

  return (
    <header
      className="fixed top-0 right-0 h-16 bg-white/90 backdrop-blur-md border-b border-border z-30 transition-all duration-250 ease-in-out flex items-center justify-between px-4 sm:px-6 select-none"
      style={{
        left: typeof window !== "undefined" && window.innerWidth >= 768 
          ? (isCollapsed ? "72px" : "260px") 
          : "0px",
      }}
    >
      {/* LEFT SIDE: Hamburger & Dynamic Breadcrumb trail */}
      <div className="flex items-center gap-3">
        {/* Mobile Hamburger menu */}
        <button
          onClick={() => setMobileOpen(true)}
          className="md:hidden p-2 text-textPrimary hover:bg-hoverBg rounded-xl transition-colors outline-none focus:ring-2 focus:ring-primary/20"
        >
          <Menu size={22} className="stroke-[2.2]" />
        </button>

        {/* Dynamic Breadcrumbs */}
        <nav className="hidden sm:flex items-center gap-1.5 text-sm font-medium">
          {crumbs.map((crumb, idx) => {
            const isLast = idx === crumbs.length - 1;

            return (
              <React.Fragment key={idx}>
                {idx > 0 && <ChevronRight size={14} className="text-textMuted stroke-[2.2]" />}
                {isLast ? (
                  <span className="text-textPrimary font-bold text-[14px]">
                    {crumb.label}
                  </span>
                ) : (
                  <Link
                    href={crumb.href}
                    className="text-textSecondary hover:text-primary transition-colors hover:underline underline-offset-4"
                  >
                    {crumb.label}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      </div>

      {/* CENTER: Search box (Visible on desktop) */}
      {!isResident && !isSuperAdmin && (
        <div className="hidden lg:block relative w-[280px]">
          <span className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none text-textMuted">
            <Search size={16} />
          </span>
          <input
            type="text"
            placeholder="Search anything... (⌘K)"
            className="w-full bg-inputBg border border-border rounded-full py-2 pl-10 pr-4 text-[13px] text-textPrimary placeholder:text-textMuted focus:bg-white focus:outline-none focus:ring-4 focus:ring-primary/12 transition-all"
          />
        </div>
      )}

      {/* RIGHT SIDE: Widgets controls */}
      <div className="flex items-center gap-2 sm:gap-4">
        
        {/* Notification Bell Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifOpen(!notifOpen)}
            className={`p-2 rounded-full hover:bg-hoverBg transition-colors relative focus:outline-none ${
              notifOpen ? "bg-hoverBg" : ""
            }`}
          >
            <Bell size={20} className="text-textSecondary" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-error rounded-full ring-2 ring-white animate-pulse" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2.5 w-[320px] max-w-[90vw] bg-white rounded-2xl border border-border shadow-pop py-2 z-50 animate-popIn origin-top-right">
              <div className="flex justify-between items-center px-4 py-2 border-b border-border/80">
                <span className="text-xs font-bold text-textPrimary uppercase tracking-wider">
                  Notifications ({unreadCount})
                </span>
                <button 
                  onClick={markAllRead}
                  className="text-xs font-semibold text-primary hover:text-primary-hover hover:underline transition-colors"
                >
                  Mark all read
                </button>
              </div>

              <div className="divide-y divide-border/60 max-h-[350px] overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-textMuted text-xs font-semibold">
                    No notifications yet — updates from your PG will appear here.
                  </div>
                ) : (
                  notifications.map((notif) => {
                    const Icon = getIconComponent(notif.icon);
                    return (
                      <div key={notif.id} className={`p-3.5 hover:bg-hoverBg flex gap-3 transition-colors relative ${notif.unread ? "bg-[#FFF3E8]/30" : ""}`}>
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${notif.color || "text-[#FF6B00] bg-[#FFF3E8]"}`}>
                          <Icon size={16} />
                        </div>
                        <div className="space-y-0.5 min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1">
                            <p className={`text-xs font-bold text-textPrimary leading-normal truncate ${notif.unread ? "font-black" : ""}`}>
                              {notif.text}
                            </p>
                            {notif.unread && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#FF6B00] shrink-0 mt-1.5" />
                            )}
                          </div>
                          {notif.subText && (
                            <p className="text-[10.5px] text-textSecondary font-semibold leading-relaxed line-clamp-2 pr-1">
                              {notif.subText}
                            </p>
                          )}
                          <span className="text-[9px] text-textMuted block font-bold uppercase tracking-wider mt-0.5">
                            {notif.time}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Owner switcher — superadmin support mode */}
        {isSuperAdmin && <OwnerSwitcher compact />}

        {/* PG Property Selector */}
        {isResident ? (
          <div className="flex items-center gap-2 bg-[#FFF9F3] border border-[#FF6B00]/15 text-primary rounded-xl py-1.5 px-3 select-none">
            <Building2 size={16} className="text-primary" />
            <span className="text-[13px] font-extrabold text-textPrimary max-w-[84px] sm:max-w-[150px] truncate uppercase tracking-wider">
              {currentPGName}
            </span>
          </div>
        ) : (
          <div className="relative" ref={pgDropdownRef}>
            <button
              onClick={() => setPgDropdownOpen(!pgDropdownOpen)}
              className="flex items-center gap-2 bg-inputBg border border-border hover:bg-hoverBg rounded-xl py-1.5 px-3 select-none transition-colors outline-none cursor-pointer"
            >
              <Building2 size={16} className="text-primary" />
              <span className="text-[13px] font-bold text-textPrimary max-w-[84px] sm:max-w-[150px] truncate">
                {currentPG ? currentPG.name : "Select PG Property"}
              </span>
              <ChevronDown size={14} className="text-textMuted" />
            </button>

            {pgDropdownOpen && (
              <div className="absolute right-0 mt-2.5 w-[240px] bg-white rounded-2xl border border-border shadow-pop py-2.5 z-50 animate-popIn origin-top-right text-xs font-semibold text-textSecondary">
                <div className="px-4 py-1.5 border-b border-border/85 text-[10px] font-extrabold text-textMuted uppercase tracking-wider">
                  My PG Properties
                </div>
                
                <div className="max-h-[200px] overflow-y-auto divide-y divide-border/60">
                  {selectorProperties.length === 0 ? (
                    <div className="px-4 py-3 text-textMuted italic text-center">
                      No properties found
                    </div>
                  ) : (
                    selectorProperties.map((p) => (
                      <button
                        key={p.id}
                        onClick={async () => {
                          if (isViewingAs) {
                            // Support mode: switch locally only — never
                            // mutate the owner's saved active property.
                            setPG(p);
                            queryClient.invalidateQueries();
                          } else {
                            await selectProperty(p.id);
                          }
                          setPgDropdownOpen(false);
                        }}
                        className={`w-full text-left px-4 py-2.5 hover:bg-hoverBg flex items-center justify-between transition-colors outline-none ${
                          currentPG?.id === p.id ? "text-primary font-bold bg-primary/5" : "text-textSecondary"
                        }`}
                      >
                        <span className="truncate pr-2">{p.name}</span>
                        {currentPG?.id === p.id && (
                          <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />
                        )}
                      </button>
                    ))
                  )}
                </div>

                <div className="my-1.5 border-t border-border/85" />
                <Link
                  href="/dashboard/multi-pg"
                  onClick={() => setPgDropdownOpen(false)}
                  className="flex items-center justify-center gap-1.5 px-4 py-2 text-primary hover:text-primary-hover hover:underline transition-colors text-center"
                >
                  <span>{isViewingAs ? "Owner Properties" : "Manage Portfolio"}</span>
                  <ChevronRight size={14} />
                </Link>
              </div>
            )}
          </div>
        )}

        {/* User Account initials drop-down */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2.5 hover:opacity-90 transition-opacity focus:outline-none group"
          >
            {user?.profile_photo ? (
              <div className="w-9 h-9 rounded-full overflow-hidden border border-primary/15 shadow-sm transition-transform group-hover:scale-105">
                <img
                  src={user.profile_photo}
                  alt={displayName}
                  className="w-full h-full object-cover select-none"
                />
              </div>
            ) : (
              <div className="w-9 h-9 bg-gradient-to-br from-primary to-amber-500 text-white flex items-center justify-center rounded-full font-display font-bold text-[13px] shadow-primary select-none transition-transform group-hover:scale-105">
                {initials}
              </div>
            )}
            
            <div className="hidden sm:block text-left select-none max-w-[100px]">
              <span className="block text-xs font-bold text-textPrimary leading-tight truncate">
                {displayName}
              </span>
              <span className="block text-[10px] text-textMuted uppercase tracking-wider leading-none font-bold">
                {roleLabel}
              </span>
            </div>

            <ChevronDown size={14} className="text-textMuted group-hover:text-textPrimary transition-colors" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2.5 w-[240px] bg-white rounded-2xl border border-border shadow-pop py-2.5 z-50 animate-popIn origin-top-right font-medium">
              <div className="px-4 pb-2.5 mb-1.5 border-b border-border/80">
                <p className="text-sm font-bold text-textPrimary truncate">{displayName}</p>
                {user?.email && <p className="text-[11px] text-textMuted truncate">{user.email}</p>}
                <span className="badge-saffron mt-1.5">{roleLabel}</span>
              </div>
              {isSuperAdmin && (
                <>
                  <Link
                    href="/superadmin"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-textSecondary hover:bg-hoverBg hover:text-textPrimary transition-colors"
                  >
                    <ShieldCheck size={16} className="text-violet2-600" />
                    <span>Superadmin Home</span>
                  </Link>
                  <Link
                    href="/superadmin/reports"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-textSecondary hover:bg-hoverBg hover:text-textPrimary transition-colors"
                  >
                    <BarChart3 size={16} className="text-violet2-600" />
                    <span>Platform Reports</span>
                  </Link>
                </>
              )}
              <Link
                href="/dashboard/profile"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-textSecondary hover:bg-hoverBg hover:text-textPrimary transition-colors"
              >
                <User size={16} className="text-textSecondary" />
                <span>My Profile</span>
              </Link>
              {!isResident && (
                <Link
                  href="/dashboard/settings"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-textSecondary hover:bg-hoverBg hover:text-textPrimary transition-colors"
                >
                  <Settings size={16} className="text-textSecondary" />
                  <span>PG Settings</span>
                </Link>
              )}
              <Link
                href="/dashboard/help"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-textSecondary hover:bg-hoverBg hover:text-textPrimary transition-colors"
              >
                <HelpCircle size={16} className="text-textSecondary" />
                <span>Help & Support</span>
              </Link>
              
              <div className="my-1.5 border-t border-border/80" />
              
              <button
                onClick={() => {
                  setProfileOpen(false);
                  clearViewAs();
                  clearPG();
                  logout(); // Fire authentication sign out hook
                }}
                className="flex items-center gap-3 px-4 py-2.5 text-xs font-bold text-error w-full text-left hover:bg-error/5 transition-colors focus:outline-none"
              >
                <LogOut size={16} className="text-error" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>

      </div>
    </header>
  );
}
