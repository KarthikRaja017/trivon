"use client";

/**
 * Superadmin API client + response normalisation.
 *
 * Contract (backend implements in parallel):
 *  GET  /api/superadmin/owners            -> [{id,name,email,plan,subscription_status,properties_count,residents_count,created_at}]
 *  POST /api/superadmin/view-as/start     {owner_id}
 *  POST /api/superadmin/view-as/stop
 *  GET  /api/superadmin/reports?from&to&plan
 *       -> {overview, subscriptions, collections, dues_ageing, growth, top_properties, inactive_owners, module_usage}
 *  GET  /api/superadmin/reports/export.csv
 *
 * Normalisers accept the contract fields plus the older aliases the
 * owners endpoint already returns (pg_count, is_active, phone) so the
 * UI never breaks on a field rename. Missing values stay null and are
 * rendered as "—" / empty states — never invented.
 */
import api from "./axios";
import { clearViewAs, setViewAs, type ViewAsOwner } from "./viewAs";
import { usePGStore } from "../store/pgStore";

/* ------------------------------------------------------------------ */
/* Owners                                                              */
/* ------------------------------------------------------------------ */

export interface OwnerSummary {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  plan: string | null;
  subscriptionStatus: string | null;
  propertiesCount: number | null;
  residentsCount: number | null;
  isActive: boolean | null;
  createdAt: string | null;
}

type Raw = Record<string, unknown>;

const asRecord = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const asArray = (v: unknown): Raw[] =>
  Array.isArray(v) ? v.map(asRecord) : [];
const num = (o: Raw, keys: string[]): number | null => {
  for (const k of keys) {
    const v = o[k];
    if (v !== undefined && v !== null && v !== "" && !Number.isNaN(Number(v))) return Number(v);
  }
  return null;
};
const str = (o: Raw, keys: string[]): string | null => {
  for (const k of keys) {
    const v = o[k];
    if (typeof v === "string" && v.trim()) return v;
    if (typeof v === "number") return String(v);
  }
  return null;
};
/** Pull a list out of a section that may be an array or wrap one. */
const listFrom = (section: unknown, keys: string[]): Raw[] => {
  if (Array.isArray(section)) return asArray(section);
  const o = asRecord(section);
  for (const k of keys) if (Array.isArray(o[k])) return asArray(o[k]);
  return [];
};

export function normalizeOwner(raw: unknown): OwnerSummary {
  const o = asRecord(raw);
  const isActive =
    typeof o.is_active === "boolean" ? o.is_active
    : typeof o.active === "boolean" ? o.active
    : null;
  return {
    id: String(o.id ?? o.owner_id ?? ""),
    name: str(o, ["name", "owner_name", "full_name"]) || "Unnamed owner",
    email: str(o, ["email"]) || "",
    phone: str(o, ["phone"]),
    plan: str(o, ["plan", "subscription_plan", "plan_name", "tier"]),
    subscriptionStatus:
      str(o, ["subscription_status", "status"]) ||
      (isActive === null ? null : isActive ? "active" : "inactive"),
    propertiesCount: num(o, ["properties_count", "property_count", "pg_count", "total_properties", "properties"]),
    residentsCount: num(o, ["residents_count", "resident_count", "total_residents", "residents"]),
    isActive,
    createdAt: str(o, ["created_at", "joined_at", "joined_on"]),
  };
}

export async function fetchOwners(): Promise<OwnerSummary[]> {
  const res = await api.get("/superadmin/owners");
  const data = res.data?.data ?? res.data;
  const list = Array.isArray(data) ? data : data?.owners ?? data?.items ?? [];
  return (Array.isArray(list) ? list : []).map(normalizeOwner).filter((o) => o.id);
}

/* ------------------------------------------------------------------ */
/* View-as (support mode)                                              */
/* ------------------------------------------------------------------ */

/**
 * Start viewing as an owner: tell the backend, persist the selection
 * (axios then sends X-View-As-Owner), drop any previously selected PG
 * so the previous owner's property can never leak into this session,
 * and hard-navigate to the owner dashboard. A full navigation is
 * deliberate — every screen, query cache and effect refetches with
 * the new header, so the superadmin sees exactly that owner's data.
 * Works the same when switching directly from one owner to another.
 */
export async function startViewAs(owner: OwnerSummary | ViewAsOwner): Promise<void> {
  await api.post("/superadmin/view-as/start", { owner_id: owner.id });
  usePGStore.getState().clearPG();
  setViewAs({
    id: owner.id,
    name: owner.name,
    email: owner.email || undefined,
    plan: owner.plan ?? null,
  });
  window.location.assign("/dashboard");
}

/** Exit support mode and return to the superadmin dashboard. Local
 *  state is cleared even if the stop call fails, so the admin is
 *  never stuck viewing as an owner. */
export async function stopViewAs(): Promise<void> {
  try {
    await api.post("/superadmin/view-as/stop");
  } catch {
    /* still exit locally — the header is what scopes the data */
  } finally {
    clearViewAs();
    usePGStore.getState().clearPG();
    window.location.assign("/superadmin");
  }
}

/* ------------------------------------------------------------------ */
/* Reports                                                             */
/* ------------------------------------------------------------------ */

export interface ReportFilters {
  from?: string; // YYYY-MM-DD
  to?: string;
  plan?: string; // "" = all plans
}

/** Published list pricing (₹/month) — used only to estimate MRR when
 *  the backend does not return one, and labelled as an estimate. */
export const PLAN_PRICES: Record<string, number> = {
  starter: 1499,
  professional: 3499,
  pro: 3499,
};

export interface PlatformReports {
  overview: {
    totalOwners: number | null;
    totalProperties: number | null;
    totalResidents: number | null;
    activeSubscriptions: number | null;
    mrr: number | null;
    totalCollections: number | null;
    outstandingDues: number | null;
    occupancyRate: number | null;
    pendingProperties: number | null;
  };
  subscriptions: {
    byPlan: { plan: string; count: number; mrr: number | null }[];
    byStatus: { status: string; count: number }[];
    mrrEstimate: number | null;
    mrrIsEstimate: boolean;
  };
  collections: {
    byMonth: { month: string; collected: number; billed: number | null }[];
    totalCollected: number | null;
    totalBilled: number | null;
  };
  duesAgeing: { bucket: string; amount: number; count: number | null }[];
  growth: { month: string; owners: number | null; residents: number | null }[];
  topProperties: {
    id: string; name: string; ownerName: string | null;
    residents: number | null; occupancyRate: number | null; collections: number | null;
  }[];
  inactiveOwners: {
    id: string; name: string; email: string; plan: string | null;
    lastActiveAt: string | null; propertiesCount: number | null;
  }[];
  moduleUsage: { module: string; count: number }[];
}

const monthLabel = (raw: string | null): string => {
  if (!raw) return "—";
  const m = raw.match(/^(\d{4})-(\d{2})/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
    return d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
  }
  return raw;
};

export function normalizeReports(payload: unknown): PlatformReports {
  const root = asRecord(payload);
  const ov = asRecord(root.overview);
  const subs = asRecord(root.subscriptions);
  const coll = asRecord(root.collections);
  const growthRaw = root.growth;

  const byPlanList = listFrom(root.subscriptions, ["by_plan", "plans", "plan_breakdown"]);
  const byPlan = byPlanList.length
    ? byPlanList.map((r) => ({
        plan: str(r, ["plan", "plan_name", "name", "tier"]) || "Unknown",
        count: num(r, ["count", "owners", "subscriptions", "total"]) ?? 0,
        mrr: num(r, ["mrr", "monthly_revenue", "revenue"]),
      }))
    : Object.entries(asRecord(subs.by_plan))
        .filter(([, v]) => typeof v === "number")
        .map(([plan, count]) => ({ plan, count: count as number, mrr: null }));
  const byStatus = listFrom(subs.by_status ?? subs.statuses, []).length
    ? listFrom(subs.by_status ?? subs.statuses, []).map((r) => ({
        status: str(r, ["status", "subscription_status", "name"]) || "Unknown",
        count: num(r, ["count", "owners", "subscriptions", "total"]) ?? 0,
      }))
    : Object.entries(asRecord(subs.by_status))
        .filter(([, v]) => typeof v === "number")
        .map(([status, count]) => ({ status, count: count as number }));

  const backendMrr =
    num(ov, ["mrr", "mrr_estimate", "monthly_recurring_revenue"]) ??
    num(subs, ["mrr", "mrr_estimate", "monthly_recurring_revenue", "estimated_mrr"]);
  const planMrrSum = byPlan.reduce((sum, p) => {
    if (p.mrr !== null) return sum + p.mrr;
    const price = PLAN_PRICES[p.plan.toLowerCase()];
    return price ? sum + price * p.count : sum;
  }, 0);
  const mrrEstimate = backendMrr ?? (byPlan.length ? planMrrSum : null);

  const collByMonth = listFrom(root.collections, ["by_month", "monthly", "months", "trend"]).map((r) => ({
    month: monthLabel(str(r, ["month", "label", "period", "date"])),
    collected: num(r, ["collected", "collections", "amount", "total_collected", "revenue"]) ?? 0,
    billed: num(r, ["billed", "total_billed", "invoiced"]),
  }));

  const ageingList = listFrom(root.dues_ageing, ["buckets", "ageing", "by_bucket"]);
  const duesAgeing = ageingList.length
    ? ageingList.map((r) => ({
        bucket: str(r, ["bucket", "label", "range", "ageing_bucket"]) || "—",
        amount: num(r, ["amount", "outstanding", "total", "dues"]) ?? 0,
        count: num(r, ["count", "invoices", "invoice_count"]),
      }))
    : Object.entries(asRecord(root.dues_ageing))
        .filter(([, v]) => typeof v === "number" || (v && typeof v === "object"))
        .map(([bucket, v]) => ({
          bucket,
          amount: typeof v === "number" ? v : num(asRecord(v), ["amount", "outstanding", "total"]) ?? 0,
          count: typeof v === "number" ? null : num(asRecord(v), ["count", "invoices"]),
        }));

  // Growth: either [{month, owners, residents}] or
  // {owners_by_month:[{month,count}], residents_by_month:[...]}.
  let growth: PlatformReports["growth"] = [];
  const growthList = listFrom(growthRaw, ["by_month", "monthly", "months", "trend"]);
  if (growthList.length) {
    growth = growthList.map((r) => ({
      month: monthLabel(str(r, ["month", "label", "period", "date"])),
      owners: num(r, ["owners", "new_owners", "owner_count", "owners_count"]),
      residents: num(r, ["residents", "new_residents", "resident_count", "residents_count"]),
    }));
  } else {
    const g = asRecord(growthRaw);
    const ownersByMonth = listFrom(g.owners_by_month ?? g.owners, []);
    const residentsByMonth = listFrom(g.residents_by_month ?? g.residents, []);
    const months = new Map<string, { month: string; owners: number | null; residents: number | null }>();
    const put = (rows: Raw[], key: "owners" | "residents") =>
      rows.forEach((r) => {
        const label = monthLabel(str(r, ["month", "label", "period", "date"]));
        const row = months.get(label) ?? { month: label, owners: null, residents: null };
        row[key] = num(r, ["count", "new", "total", key, `${key}_count`]);
        months.set(label, row);
      });
    put(ownersByMonth, "owners");
    put(residentsByMonth, "residents");
    growth = Array.from(months.values());
  }

  const moduleList = listFrom(root.module_usage, ["modules", "by_module", "usage"]);
  const moduleUsage = (moduleList.length
    ? moduleList.map((r) => ({
        module: str(r, ["module", "name", "label"]) || "—",
        count: num(r, ["count", "usage", "events", "total", "active_users", "users"]) ?? 0,
      }))
    : Object.entries(asRecord(root.module_usage))
        .filter(([, v]) => typeof v === "number")
        .map(([module, count]) => ({ module, count: count as number }))
  ).sort((a, b) => b.count - a.count);

  return {
    overview: {
      totalOwners: num(ov, ["total_owners", "owners", "owners_count"]),
      totalProperties: num(ov, ["total_properties", "properties", "total_pgs", "properties_count", "pgs"]),
      totalResidents: num(ov, ["total_residents", "residents", "residents_count"]),
      activeSubscriptions:
        num(ov, ["active_subscriptions", "subscriptions_active", "active_owners"]) ??
        byStatus.find((s) => s.status.toLowerCase() === "active")?.count ??
        null,
      mrr: backendMrr,
      totalCollections:
        num(ov, ["total_collections", "collections", "collected"]) ??
        num(coll, ["total_collected", "total", "collected"]) ??
        (collByMonth.length ? collByMonth.reduce((s, m) => s + m.collected, 0) : null),
      outstandingDues:
        num(ov, ["outstanding_dues", "total_dues", "dues", "outstanding"]) ??
        (duesAgeing.length ? duesAgeing.reduce((s, b) => s + b.amount, 0) : null),
      occupancyRate: num(ov, ["occupancy_rate", "occupancy"]),
      pendingProperties: num(ov, ["pending_properties", "pending_pgs", "pending_approvals"]),
    },
    subscriptions: { byPlan, byStatus, mrrEstimate, mrrIsEstimate: backendMrr === null && mrrEstimate !== null },
    collections: {
      byMonth: collByMonth,
      totalCollected:
        num(coll, ["total_collected", "total", "collected"]) ??
        (collByMonth.length ? collByMonth.reduce((s, m) => s + m.collected, 0) : null),
      totalBilled:
        num(coll, ["total_billed", "billed"]) ??
        (collByMonth.some((m) => m.billed !== null)
          ? collByMonth.reduce((s, m) => s + (m.billed ?? 0), 0)
          : null),
    },
    duesAgeing,
    growth,
    topProperties: listFrom(root.top_properties, ["properties", "items"]).map((r) => ({
      id: String(r.id ?? r.property_id ?? r.pg_id ?? ""),
      name: str(r, ["name", "property_name", "pg_name"]) || "Unnamed property",
      ownerName: str(r, ["owner_name", "owner"]),
      residents: num(r, ["residents_count", "residents", "active_residents"]),
      occupancyRate: num(r, ["occupancy_rate", "occupancy"]),
      collections: num(r, ["collections", "total_collections", "collected", "revenue"]),
    })),
    inactiveOwners: listFrom(root.inactive_owners, ["owners", "items"]).map((r) => ({
      id: String(r.id ?? r.owner_id ?? ""),
      name: str(r, ["name", "owner_name"]) || "Unnamed owner",
      email: str(r, ["email"]) || "",
      plan: str(r, ["plan", "subscription_plan"]),
      lastActiveAt: str(r, ["last_active_at", "last_login", "last_activity_at", "inactive_since"]),
      propertiesCount: num(r, ["properties_count", "pg_count", "property_count"]),
    })),
    moduleUsage,
  };
}

export async function fetchReports(filters: ReportFilters): Promise<PlatformReports> {
  const params: Record<string, string> = {};
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;
  if (filters.plan) params.plan = filters.plan;
  const res = await api.get("/superadmin/reports", { params });
  return normalizeReports(res.data?.data ?? res.data);
}

/** Download the CSV export with the auth header attached (a plain
 *  link would not carry the bearer token). */
export async function downloadReportsCsv(filters: ReportFilters): Promise<void> {
  const params: Record<string, string> = {};
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;
  if (filters.plan) params.plan = filters.plan;
  const res = await api.get("/superadmin/reports/export.csv", {
    params,
    responseType: "blob",
  });
  const disposition = String(res.headers?.["content-disposition"] || "");
  const filename =
    disposition.match(/filename="?([^";]+)"?/)?.[1] ||
    `trivon-platform-report-${filters.from || "all"}-to-${filters.to || "today"}.csv`;
  const url = URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
