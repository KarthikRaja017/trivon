'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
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
  ChevronLeft,
  ChevronRight,
  LucideIcon,
  Bell,
  User,
} from 'lucide-react';
import { useSidebarStore } from '../../store/sidebarStore';
import { useAuthStore } from '../../store/authStore';
import { useResidentById } from '../../hooks/residents/useResidentById';

interface NavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  isCollapsed: boolean;
}

function NavItem({ href, icon: Icon, label, isCollapsed }: NavItemProps) {
  const pathname = usePathname();
  const isActive =
    pathname === href || (href !== '/dashboard' && pathname.startsWith(href));

  return (
    <Link
      href={href}
      className={`flex items-center rounded-xl py-3 px-3.5 transition-all duration-150 relative group ${
        isActive
          ? 'bg-primary/8 text-primary font-semibold'
          : 'text-textSecondary hover:bg-hoverBg hover:text-textPrimary'
      }`}
      style={{
        margin: '2px 8px',
      }}
      title={isCollapsed ? label : undefined}>
      {/* Active internal left border highlight */}
      {isActive && (
        <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-primary rounded-full" />
      )}

      <div
        className={`flex items-center justify-center ${isCollapsed ? 'mx-auto' : ''}`}>
        <Icon
          className={`shrink-0 transition-colors ${
            isActive
              ? 'text-primary'
              : 'text-textSecondary group-hover:text-textPrimary'
          }`}
          size={20}
        />
      </div>

      {!isCollapsed && (
        <span className="ml-3 text-[14px] tracking-wide truncate">{label}</span>
      )}
    </Link>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, toggleCollapsed } = useSidebarStore();
  const { user } = useAuthStore();
  const role = user?.role || 'resident';

  const isResident = user?.role === 'resident';

  const settingsHref = isResident ? '/dashboard/profile' : '/dashboard/settings';
  const settingsLabel = isResident ? 'My Profile' : 'Settings';
  const settingsIcon = isResident ? User : Settings;

  const rawGroups = [
    {
      title: 'Overview',
      items: [
        {
          href: '/dashboard',
          icon: LayoutDashboard,
          label: 'Dashboard',
          roles: ['owner', 'staff', 'resident'],
        },
      ],
    },
    {
      title: 'Management',
      items: [
        {
          href: '/dashboard/food',
          icon: Utensils,
          label: 'Food',
          roles: ['owner', 'staff', 'resident'],
        },
        {
          href: '/dashboard/financials',
          icon: IndianRupee,
          label: 'Financials',
          roles: ['owner', 'staff', 'resident'],
        },
        {
          href: '/dashboard/maintenance',
          icon: Wrench,
          label: 'Maintenance',
          roles: ['owner', 'staff', 'resident'],
        },
        {
          href: '/dashboard/residents',
          icon: Users,
          label: 'Residents',
          roles: ['owner', 'staff'],
        },
      ],
    },
    {
      title: 'Operations',
      items: [
        {
          href: '/dashboard/inventory',
          icon: Package,
          label: 'Inventory',
          roles: ['owner', 'staff'],
        },
        {
          href: '/dashboard/notifications',
          icon: Bell,
          label: 'Notification Desk',
          roles: ['owner', 'staff'],
        },
        // {
        //   href: '/dashboard/security',
        //   icon: Shield,
        //   label: 'Security',
        //   roles: ['owner', 'staff', 'resident'],
        // },
        {
          href: '/dashboard/staff',
          icon: UserCheck,
          label: 'Staff',
          roles: ['owner'],
        },
      ],
    },
    {
      title: 'Insights',
      items: [
        {
          href: '/dashboard/analytics',
          icon: BarChart3,
          label: 'Analytics',
          roles: ['owner', 'staff'],
        },
        {
          href: '/dashboard/multi-pg',
          icon: Building2,
          label: 'Multi-PG',
          roles: ['owner'],
        },
      ],
    },
  ];

  // Filter groups and items depending on active authenticated user roles
  const navigationGroups = rawGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <aside
      className="hidden md:flex flex-col fixed left-0 top-0 h-screen bg-white border-r border-border z-40 transition-all duration-250 ease-in-out select-none"
      style={{
        width: isCollapsed ? '72px' : '260px',
      }}>
      {/* Brand logo header */}
      <div
        className="flex items-center h-16 border-b border-border px-4 transition-all duration-250 overflow-hidden"
        style={{
          justifyContent: isCollapsed ? 'center' : 'flex-start',
        }}>
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 bg-primary/10 text-primary flex items-center justify-center rounded-xl shrink-0">
            {/* <div className="w-9 h-9 bg-white text-primary flex items-center justify-center rounded-xl shadow-md"> */}
            <img src="/head.png" alt="Trivon Logo" className="w-10 h-10" />
          </div>
          {!isCollapsed && (
            <span className="font-sans font-bold text-[20px] text-textPrimary tracking-tight">
              Trivon
            </span>
          )}
        </div>
      </div>

      {/* Nav groups section */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden pt-4 pb-2 scrollbar-thin">
        {navigationGroups.map((group, groupIdx) => (
          <div key={groupIdx} className="mb-5">
            {/* Collapsible header label or divider */}
            {isCollapsed ? (
              <div className="mx-4 my-2 border-t border-border/80" />
            ) : (
              <h5 className="px-5 mb-2 text-[10px] font-bold text-textMuted uppercase tracking-widest leading-none">
                {group.title}
              </h5>
            )}

            <div className="space-y-0.5">
              {group.items.map((item, idx) => (
                <NavItem
                  key={idx}
                  href={item.href}
                  icon={item.icon}
                  label={item.label}
                  isCollapsed={isCollapsed}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Footer / Settings and Collapse control section */}
      <div className="border-t border-border py-2 flex flex-col bg-white">
        {isResident && user?.profile_photo ? (
          <Link
            href={settingsHref}
            className={`flex items-center rounded-xl py-3 px-3.5 transition-all duration-150 relative group ${
              pathname === settingsHref || pathname.startsWith(settingsHref)
                ? 'bg-primary/8 text-primary font-semibold'
                : 'text-textSecondary hover:bg-hoverBg hover:text-textPrimary'
            }`}
            style={{
              margin: '2px 8px',
            }}
            title={isCollapsed ? settingsLabel : undefined}>
            {(pathname === settingsHref || pathname.startsWith(settingsHref)) && (
              <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-primary rounded-full" />
            )}
            <div className={`flex items-center justify-center shrink-0 ${isCollapsed ? 'mx-auto' : ''}`}>
              <img
                src={user.profile_photo}
                alt={user.name}
                className="w-5 h-5 rounded-full object-cover border border-primary/20 shadow-sm"
              />
            </div>
            {!isCollapsed && (
              <span className="ml-3 text-[14px] tracking-wide truncate">{settingsLabel}</span>
            )}
          </Link>
        ) : (
          <NavItem
            href={settingsHref}
            icon={settingsIcon}
            label={settingsLabel}
            isCollapsed={isCollapsed}
          />
        )}

        {/* Desktop sidebar collapse trigger button */}
        <button
          onClick={toggleCollapsed}
          className="flex items-center py-3 px-3.5 mx-2 rounded-xl text-textSecondary hover:bg-hoverBg hover:text-primary transition-all duration-150 outline-none">
          <div
            className={`flex items-center justify-center ${isCollapsed ? 'mx-auto' : ''}`}>
            {isCollapsed ? (
              <ChevronRight size={18} />
            ) : (
              <ChevronLeft size={18} />
            )}
          </div>
          {!isCollapsed && (
            <span className="ml-3 text-[13px] font-bold tracking-wider uppercase text-textSecondary hover:text-primary">
              Collapse
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
