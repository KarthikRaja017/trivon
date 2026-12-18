"use client";

/** Notifications: real audit/activity-derived feed for the PG
 * (GET /api/resident-experience/notifications). Mark-read supported.
 * Push (FCM/WhatsApp) honestly not connected. No mock items. */
import React, { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import api from "../../../../lib/axios";
import { fmtDateTime, titleCase } from "../../../../lib/format";
import { usePGStore } from "../../../../store/pgStore";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader } from "../../../../components/ui/primitives";
import { Breadcrumbs, Tabs } from "../../../../components/ui/industrial";
import { errMsg, type AuditItem } from "../../../../components/dashboard/types";

const ENTITY_ACCENT: Record<string, "saffron" | "teal" | "violet" | "blue" | "green" | "amber" | "rose"> = {
  notice: "saffron", poll: "violet", package: "teal", gate_pass: "blue",
  sos: "rose", maintenance: "blue", invoice: "green", property: "green",
  complaint: "amber",
};

export default function NotificationsPage() {
  const { currentPG } = usePGStore();
  const [items, setItems] = useState<AuditItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const pgParam = currentPG?.id ? { pg_id: currentPG.id } : {};

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get("/resident-experience/notifications", { params: pgParam });
      setItems(res.data.data.items);
      setUnread(res.data.data.unread);
    } catch (e) {
      setError(errMsg(e, "Could not load notifications. Try again."));
    } finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPG?.id]);

  useEffect(() => { load(); }, [load]);

  const markRead = async (ids: string[] | "all") => {
    setBusy(true);
    try {
      await api.post("/resident-experience/notifications/read",
        ids === "all" ? { all: true, ...pgParam } : { ids });
      await load();
    } catch { /* keep list as-is; user can retry */ }
    finally { setBusy(false); }
  };

  if (error && !loading) return <ErrorState message={error} onRetry={load} />;

  const shown = filter === "unread" ? items.filter((i) => !i.read) : items;

  return (
    <div>
      <Breadcrumbs items={[{ label: "Home", href: "/dashboard" }, { label: "Notifications" }]} />
      <PageHeader title="Notifications" illustration="notifications"
        subtitle="Activity from your property — notices, approvals, packages, tickets and more."
        actions={unread > 0 ? (
          <Button variant="secondary" loading={busy} onClick={() => markRead("all")}>
            <CheckCheck size={16} aria-hidden /> Mark all read ({unread})
          </Button>
        ) : undefined} />

      <Tabs active={filter} onChange={setFilter} tabs={[
        { key: "all", label: "All", count: items.length },
        { key: "unread", label: "Unread", count: unread },
      ]} />

      {loading ? (
        <div className="space-y-3" aria-label="Loading notifications">
          {[1, 2, 3].map((i) => <div key={i} className="skeleton h-16 w-full" />)}
        </div>
      ) : shown.length === 0 ? (
        <EmptyState illustration="notifications"
          title={filter === "unread" ? "All caught up" : "No notifications yet"}
          message="When something happens at your property — a notice, an approval, a package — it will appear here." />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-border">
            {shown.map((item) => (
              <li key={item.id}
                className={`flex items-start gap-3 px-4 py-3.5 ${item.read ? "" : "bg-primary-50/60"}`}>
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-border">
                  <Bell size={16} className={item.read ? "text-textMuted" : "text-primary-600"} aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm ${item.read ? "font-medium text-textSecondary" : "font-semibold text-textPrimary"}`}>
                    {item.description}
                  </p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-textMuted">
                    <Badge accent={ENTITY_ACCENT[item.entity] ?? "amber"}>{titleCase(item.entity)}</Badge>
                    {item.actor_name ? <span>{item.actor_name}</span> : null}
                    <span>{fmtDateTime(item.created_at)}</span>
                  </p>
                </div>
                {!item.read && (
                  <button className="shrink-0 text-xs font-bold text-primary-700 hover:underline"
                    disabled={busy} onClick={() => markRead([item.id])}>
                    Mark read
                  </button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="mt-4 text-xs text-textMuted">
        In-app feed from the property activity trail. Push notifications (FCM) and
        WhatsApp alerts are not connected yet.
      </p>
    </div>
  );
}
