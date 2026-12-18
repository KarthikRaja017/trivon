"use client";

/** Food — daily meal operations console (industrial rebuild). */
import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, SkipForward, Users, UtensilsCrossed } from "lucide-react";
import api from "../../../../lib/axios";
import { useAuthStore } from "../../../../store/authStore";
import { usePGStore } from "../../../../store/pgStore";
import { ErrorState, PageHeader } from "../../../../components/ui/primitives";
import { Breadcrumbs, KpiStrip, Tabs } from "../../../../components/ui/industrial";
import {
  ConfirmationsRegister, CutoffSettings, FeedbackLog, GuestApprovals,
  HeadcountBoard, MenuPlanner, TokenVerify, type OperationsBoard,
} from "../../../../components/food/OperationsSections";

const TABS = [
  { key: "operations", label: "Operations" },
  { key: "register", label: "Confirmations" },
  { key: "guests", label: "Guest meals" },
  { key: "menu", label: "Menu planner" },
  { key: "feedback", label: "Feedback" },
  { key: "settings", label: "Cut-offs & charges" },
];

export default function FoodPage() {
  const user = useAuthStore((s) => s.user);
  const currentPG = usePGStore((s) => s.currentPG);
  const isStaff = user?.role === "owner" || user?.role === "staff";
  const [tab, setTab] = useState("operations");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [board, setBoard] = useState<OperationsBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadBoard = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get("/food/operations", { params: { date } });
      setBoard(res.data?.data ?? null);
    } catch (e) {
      const err = e as { response?: { data?: { message?: string } } };
      setError(err?.response?.data?.message || "Could not load the operations board. Is the backend running?");
    } finally { setLoading(false); }
  }, [date]);

  useEffect(() => { void loadBoard(); }, [loadBoard, currentPG?.id]);

  const bump = useCallback(() => {
    setRefreshKey((k) => k + 1);
    void loadBoard();
  }, [loadBoard]);

  const t = board?.totals;
  const m = board?.meals;

  return (
    <div>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Food" }]} />
      <PageHeader
        eyebrow="Daily operations"
        title="Food & meals"
        subtitle={currentPG ? `Meal operations for ${currentPG.name}` : "Meal operations"}
        illustration="food"
        actions={
          <label className="block">
            <span className="label">Operations date</span>
            <input type="date" className="input !py-2" value={date}
              onChange={(e) => setDate(e.target.value)} aria-label="Operations date" />
          </label>
        }
      />

      {error && !board ? (
        <ErrorState message={error} onRetry={() => void loadBoard()} />
      ) : (
        <>
          <KpiStrip kpis={[
            { label: "Confirmed today", accent: "amber",
              icon: <UtensilsCrossed size={16} className="text-amber2-600" aria-hidden />,
              value: t ? t.confirmed : "—",
              sub: m ? `B ${m.breakfast.confirmed} · L ${m.lunch.confirmed} · D ${m.dinner.confirmed}` : undefined },
            { label: "Claimed so far", accent: "green",
              icon: <CheckCircle2 size={16} className="text-green2-600" aria-hidden />,
              value: t ? t.claimed : "—",
              sub: t ? `${t.remaining} still to claim` : undefined },
            { label: "Skips", accent: "rose",
              icon: <SkipForward size={16} className="text-rose2-600" aria-hidden />,
              value: t ? t.skipped : "—",
              sub: t && t.missed > 0 ? `${t.missed} missed` : "Meals opted out" },
            { label: "Guest meals pending", accent: "violet",
              icon: <Users size={16} className="text-violet2-600" aria-hidden />,
              value: t ? t.guest_pending : "—",
              sub: t ? `${t.guest_approved} approved guest plate(s)` : undefined },
          ]} />

          <Tabs tabs={TABS.map((tb) => tb.key === "guests" && t
            ? { ...tb, count: t.guest_pending } : tb)}
            active={tab} onChange={setTab} />

          {tab === "operations" && (
            <>
              <HeadcountBoard board={board} loading={loading} onRefresh={() => void loadBoard()} />
              {isStaff
                ? <TokenVerify onClaimed={bump} />
                : <p className="card px-5 py-4 text-sm text-textSecondary">
                    Show your meal token QR/code at the counter — staff verify and claim it here.
                  </p>}
            </>
          )}
          {tab === "register" && <ConfirmationsRegister date={date} refreshKey={refreshKey} />}
          {tab === "guests" && (
            <GuestApprovals canDecide={isStaff} refreshKey={refreshKey} onChanged={bump} />)}
          {tab === "menu" && <MenuPlanner canEdit={isStaff} />}
          {tab === "feedback" && <FeedbackLog />}
          {tab === "settings" && <CutoffSettings canEdit={isStaff} onSaved={bump} />}
        </>
      )}
    </div>
  );
}
