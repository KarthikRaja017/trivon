"use client";

/** Recent activity from the real audit feed (no mock data). */
import React from "react";
import { AuditTimeline, type AuditEntry } from "../ui/industrial";

export default function RecentActivityFeed({
  entries, loading,
}: { entries: AuditEntry[]; loading?: boolean }) {
  return <AuditTimeline entries={entries} loading={loading} />;
}
