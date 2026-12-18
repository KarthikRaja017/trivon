"use client";

/** Resident dashboard home — mobile-first: due, today's meals, meal code,
 * complaints, notices, quick actions. All numbers from
 * GET /api/resident-experience/home (own data only, server-enforced). */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell, CalendarCheck, IndianRupee, Megaphone, Package, QrCode,
  Siren, TicketCheck, UtensilsCrossed, Wrench,
} from "lucide-react";
import api from "../../lib/axios";
import { fmtDate, inr, titleCase } from "../../lib/format";
import { useAuthStore } from "../../store/authStore";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader } from "../ui/primitives";
import { StatusPill } from "../ui/industrial";
import { errMsg, type Notice, type Ticket } from "./types";

interface MealToday {
  meal_type: string; menu: string | null; opted: boolean;
  token_status: string | null; token_code: string | null;
}
interface ResidentHome {
  resident: { name: string; room_number: string | null; bed_number: string;
              pg_name: string | null; meal_otp: string | null };
  due: { total_balance: number;
         next_due: { invoice_number: string; balance: number; due_date: string;
                     status: string; overdue: boolean } | null };
  meals_today: MealToday[];
  open_complaints: Ticket[];
  notices: Notice[];
  packages_waiting: number;
  online_payment_connected: boolean;
}

export default function ResidentDashboardHome() {
  const { user } = useAuthStore();
  const [data, setData] = useState<ResidentHome | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyMeal, setBusyMeal] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get("/resident-experience/home");
      setData(res.data.data);
    } catch (e) {
      setError(errMsg(e, "Could not load your home. Check your connection and try again."));
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const setMeal = async (meal: string, available: boolean) => {
    setBusyMeal(meal); setNotice(null);
    try {
      await api.post("/food/tokens/my-availability", {
        date: new Date().toISOString().slice(0, 10), meal_type: meal, available,
      });
      setNotice(available ? `${titleCase(meal)} confirmed for today.` : `${titleCase(meal)} skipped for today.`);
      await load();
    } catch (e) {
      setNotice(errMsg(e, "Could not update your meal. Try again."));
    } finally { setBusyMeal(null); }
  };

  if (loading) {
    return (
      <div className="space-y-4" aria-label="Loading your home">
        <div className="skeleton h-24 w-full" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="skeleton h-40 w-full" /><div className="skeleton h-40 w-full" />
        </div>
      </div>
    );
  }
  if (error || !data) return <ErrorState message={error ?? undefined} onRetry={load} />;

  const { resident, due } = data;
  const quick = [
    { href: "/billing", label: "My bills", icon: <IndianRupee size={18} aria-hidden /> },
    { href: "/resident-experience?tab=complaint", label: "Raise complaint", icon: <Wrench size={18} aria-hidden /> },
    { href: "/resident-experience?tab=gate-pass", label: "Gate pass", icon: <TicketCheck size={18} aria-hidden /> },
    { href: "/resident-experience?tab=packages", label: "My packages", icon: <Package size={18} aria-hidden /> },
    { href: "/resident-experience?tab=notices", label: "Notices & polls", icon: <Megaphone size={18} aria-hidden /> },
    { href: "/dashboard/notifications", label: "Notifications", icon: <Bell size={18} aria-hidden /> },
  ];

  return (
    <div>
      <PageHeader
        eyebrow={resident.pg_name ?? "My PG"}
        title={`Hello, ${(user?.name || resident.name).split(" ")[0]}`}
        subtitle={[
          resident.room_number ? `Room ${resident.room_number}` : null,
          `Bed ${resident.bed_number}`,
        ].filter(Boolean).join(" · ")}
        illustration="community"
      />

      {notice && (
        <p className="mb-4 rounded-xl border border-green2-100 bg-green2-50 px-4 py-3 text-sm font-medium text-textPrimary" role="status">
          {notice}
        </p>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Due card */}
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">Amount due</p>
              <p className="mt-1 font-display text-3xl font-extrabold text-textPrimary">{inr(due.total_balance)}</p>
              {due.next_due ? (
                <p className="mt-1 text-sm text-textSecondary">
                  {due.next_due.invoice_number} · {inr(due.next_due.balance)}{" "}
                  {due.next_due.overdue
                    ? <span className="font-semibold text-error">overdue since {fmtDate(due.next_due.due_date)}</span>
                    : <>due {fmtDate(due.next_due.due_date)}</>}
                </p>
              ) : (
                <p className="mt-1 text-sm text-textSecondary">Nothing outstanding. You are all paid up.</p>
              )}
            </div>
            {due.next_due && <StatusPill status={due.next_due.overdue ? "overdue" : due.next_due.status} />}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/billing" className="btn-primary btn-sm">View my bills</Link>
            <Button variant="secondary" size="sm" disabled title="Online payment is not connected yet">
              Pay online
            </Button>
          </div>
          {!data.online_payment_connected && due.total_balance > 0 && (
            <p className="mt-2 text-xs text-textSecondary">
              Online payment not connected yet — pay at office/UPI and the owner will record it.
            </p>
          )}
        </Card>

        {/* Meal code */}
        <Card className="p-5">
          <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-textMuted">
            <QrCode size={14} aria-hidden /> My meal code
          </p>
          {resident.meal_otp ? (
            <>
              <p className="mt-2 font-display text-4xl font-extrabold tracking-[0.3em] text-primary-700">
                {resident.meal_otp}
              </p>
              <p className="mt-1 text-sm text-textSecondary">
                Show this code at the dining counter to claim your meal.
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-textSecondary">
              No meal code issued yet — ask the office to generate one for you.
            </p>
          )}
          {data.packages_waiting > 0 && (
            <p className="mt-3">
              <Badge accent="amber" dot>
                {data.packages_waiting} package{data.packages_waiting === 1 ? "" : "s"} waiting at desk
              </Badge>
            </p>
          )}
        </Card>

        {/* Quick actions */}
        <Card className="p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">Quick actions</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {quick.map((q) => (
              <Link key={q.href + q.label} href={q.href}
                className="flex items-center gap-2 rounded-xl border border-border bg-white px-3 py-2.5 text-sm font-semibold text-textPrimary transition-colors hover:border-primary-100 hover:bg-primary-50">
                <span className="text-primary-600">{q.icon}</span>{q.label}
              </Link>
            ))}
          </div>
          <Link href="/resident-experience?tab=sos"
            className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-rose2-100 bg-rose2-50 px-3 py-2.5 text-sm font-bold text-rose2-600">
            <Siren size={16} aria-hidden /> SOS — need help now
          </Link>
        </Card>
      </div>

      {/* Today's meals */}
      <Card className="mt-4 p-5">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-textPrimary">
          <UtensilsCrossed size={17} className="text-primary-600" aria-hidden /> Today&apos;s meals
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {data.meals_today.map((m) => {
            const skipped = m.token_status === "cancelled";
            const claimed = m.token_status === "claimed";
            return (
              <div key={m.meal_type} className="rounded-xl border border-border p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-bold text-textPrimary">{titleCase(m.meal_type)}</p>
                  {claimed ? <StatusPill status="claimed" />
                    : skipped ? <StatusPill status="skipped" />
                    : m.token_status === "pending" ? <StatusPill status="confirmed" />
                    : <Badge accent="neutral">{m.opted ? "Not confirmed" : "Not opted"}</Badge>}
                </div>
                <p className="mt-1 min-h-10 text-sm text-textSecondary">
                  {m.menu || "Menu not published for today."}
                </p>
                {m.token_code && (
                  <p className="text-xs text-textSecondary">
                    Token <span className="font-bold tracking-widest text-textPrimary">{m.token_code}</span>
                  </p>
                )}
                {!claimed && (
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" loading={busyMeal === m.meal_type}
                      disabled={m.token_status === "pending"}
                      onClick={() => setMeal(m.meal_type, true)}>
                      <CalendarCheck size={14} aria-hidden /> Confirm
                    </Button>
                    <Button size="sm" variant="secondary" loading={busyMeal === m.meal_type}
                      disabled={skipped}
                      onClick={() => setMeal(m.meal_type, false)}>
                      Skip
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Complaints */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-textPrimary">My open complaints</h2>
            <Link href="/resident-experience?tab=complaint" className="text-sm font-semibold text-primary-700">
              Raise new
            </Link>
          </div>
          {data.open_complaints.length === 0 ? (
            <p className="py-6 text-center text-sm text-textSecondary">No open complaints. All good.</p>
          ) : (
            <ul className="mt-3 divide-y divide-border">
              {data.open_complaints.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-textPrimary">{c.title}</p>
                    <p className="text-xs text-textSecondary">{titleCase(c.category)} · {fmtDate(c.created_at)}</p>
                  </div>
                  <StatusPill status={c.sla_breached ? "breached" : c.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Notices */}
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-textPrimary">Latest notices</h2>
            <Link href="/resident-experience?tab=notices" className="text-sm font-semibold text-primary-700">
              View all
            </Link>
          </div>
          {data.notices.length === 0 ? (
            <EmptyState illustration="notifications" title="No notices yet"
              message="Announcements from your PG will appear here." />
          ) : (
            <ul className="mt-3 space-y-3">
              {data.notices.map((n) => (
                <li key={n.id} className="rounded-xl bg-muted/60 px-4 py-3">
                  <p className="text-sm font-semibold text-textPrimary">
                    {n.pinned && <Badge accent="saffron" className="mr-2">Pinned</Badge>}{n.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm text-textSecondary">{n.body}</p>
                  <p className="mt-1 text-xs text-textMuted">{fmtDate(n.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
