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
  Receipt,
  HeartHandshake,
  ClipboardList,
} from 'lucide-react';
import { useSidebarStore } from '../../store/sidebarStore';
import { useAuthStore } from '../../store/authStore';
import { useViewAs } from '../../lib/viewAs';
import Logo from '../ui/Logo';
import { ACCENT, type Accent } from '../ui/primitives';

interface NavItemProps {
  href: string;
  icon: LucideIcon;
  label: string;
  isCollapsed: boolean;
  accent?: Accent;
}

function NavItem({ href, icon: Icon, label, isCollapsed, accent = 'saffron' }: NavItemProps) {
  const pathname = usePathname();
  const isActive =
    pathname === href || (href !== '/dashboard' && pathname.startsWith(href));

  return (
    <Link
      href={href}
      className={`flex items-center rounded-xl py-3 px-3.5 transition-all duration-150 relative group ${
        isActive
          ? 'bg-primary-50 text-primary-700 font-semibold shadow-sm'
          : 'text-textSecondary hover:bg-hoverBg hover:text-textPrimary'
      } hover:translate-x-0.5`}
      style={{
        margin: '2px 8px',
      }}
      title={isCollapsed ? label : undefined}>
      {/* Active internal left border highlight */}
      {isActive && (
        <span className="absolute left-0 top-[15%] bottom-[15%] w-[3px] bg-primary rounded-full" />
      )}

      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105 ${ACCENT[accent].bg} ${ACCENT[accent].text} ${isCollapsed ? 'mx-auto' : ''}`}>
        <Icon className="shrink-0" size={18} />
      </span>

      {!isCollapsed && (
        <span className="ml-3 text-[14px] font-medium tracking-wide truncate">{label}</span>
      )}
    </Link>
  );
}

export default function Sidebar() {
  const pathname = usePathname();
  const { isCollapsed, toggleCollapsed } = useSidebarStore();
  const { user } = useAuthStore();
  const viewAs = useViewAs();
  // Support mode: show the owner's exact menu.
  const role = user?.role === 'superadmin' && viewAs ? 'owner' : user?.role || 'resident';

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
          label: 'Dashboard', accent: 'saffron' as Accent,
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
          label: 'Food', accent: 'amber' as Accent,
          roles: ['owner', 'staff', 'resident'],
        },
        {
          href: '/dashboard/financials',
          icon: IndianRupee,
          label: 'Financials', accent: 'green' as Accent,
          roles: ['owner', 'staff', 'resident'],
        },
        {
          href: '/dashboard/maintenance',
          icon: Wrench,
          label: 'Maintenance', accent: 'blue' as Accent,
          roles: ['owner', 'staff', 'resident'],
        },
        {
          href: '/dashboard/residents',
          icon: Users,
          label: 'Residents', accent: 'violet' as Accent,
          roles: ['owner', 'staff'],
        },
        {
          href: '/dashboard/rooms',
          icon: Bed,
          label: 'Rooms & Beds', accent: 'blue' as Accent,
          roles: ['owner', 'staff'],
        },
        {
          href: '/billing',
          icon: Receipt,
          label: 'My Bills', accent: 'green' as Accent,
          roles: ['resident'],
        },
        {
          href: '/resident-experience',
          icon: HeartHandshake,
          label: 'Community', accent: 'violet' as Accent,
          roles: ['resident'],
        },
      ],
    },
    {
      title: 'Operations',
      items: [
        {
          href: '/operations',
          icon: ClipboardList,
          label: 'Today Board', accent: 'saffron' as Accent,
          roles: ['owner', 'staff'],
        },
        {
          href: '/dashboard/inventory',
          icon: Package,
          label: 'Inventory', accent: 'teal' as Accent,
          roles: ['owner', 'staff'],
        },
        {
          href: '/dashboard/notifications',
          icon: Bell,
          label: 'Notifications', accent: 'amber' as Accent,
          roles: ['owner', 'staff', 'resident'],
        },
        {
          href: '/dashboard/security',
          icon: Shield,
          label: 'Security & Gate', accent: 'blue' as Accent,
          roles: ['owner', 'staff', 'resident'],
        },
        {
          href: '/dashboard/staff',
          icon: UserCheck,
          label: 'Staff', accent: 'rose' as Accent,
          roles: ['owner', 'staff'],
        },
      ],
    },
    {
      title: 'Insights',
      items: [
        {
          href: '/dashboard/analytics',
          icon: BarChart3,
          label: 'Analytics', accent: 'violet' as Accent,
          roles: ['owner', 'staff'],
        },
        {
          href: '/dashboard/multi-pg',
          icon: Building2,
          label: 'Multi-PG', accent: 'green' as Accent,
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
        <Logo href="/dashboard" compact={isCollapsed} />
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
                  accent={item.accent}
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
                ? 'bg-primary-50 text-primary-700 font-semibold'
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
              <span className="ml-3 text-[14px] font-medium tracking-wide truncate">{settingsLabel}</span>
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
          className="flex items-center py-3 px-3.5 mx-2 rounded-xl text-textSecondary hover:bg-hoverBg hover:text-primary-700 transition-all duration-150 outline-none">
          <div
            className={`flex items-center justify-center ${isCollapsed ? 'mx-auto' : ''}`}>
            {isCollapsed ? (
              <ChevronRight size={18} />
            ) : (
              <ChevronLeft size={18} />
            )}
          </div>
          {!isCollapsed && (
            <span className="ml-3 text-[13px] font-bold tracking-wider uppercase text-textSecondary">
              Collapse
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}
