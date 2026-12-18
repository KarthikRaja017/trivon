"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Boxes, DoorOpen, Package, Plus, TriangleAlert, Wallet, X } from "lucide-react";
import api from "../../../../lib/axios";
import { inr, fmtDateTime, titleCase } from "../../../../lib/format";
import { PageHeader, Button, Badge, ErrorState } from "../../../../components/ui/primitives";
import {
  KpiStrip, Tabs, Breadcrumbs, AuditTimeline, type AuditEntry,
} from "../../../../components/ui/industrial";
import AssetsTab from "../../../../components/inventory/AssetsTab";
import {
  ConsumablesTab, PurchasesTab, WastageTab,
} from "../../../../components/inventory/StockTabs";
import {
  errMsg, type Allocation, type InventoryItem, type InventorySummary,
  type LedgerEntry, type Procurement, type RoomOption,
} from "../../../../components/inventory/types";

export default function InventoryPage() {
  const [tab, setTab] = useState("assets");
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [purchases, setPurchases] = useState<Procurement[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [wastage, setWastage] = useState<LedgerEntry[]>([]);
  const [wastageMonthTotal, setWastageMonthTotal] = useState(0);
  const [rooms, setRooms] = useState<RoomOption[]>([]);
  const [summary, setSummary] = useState<InventorySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<InventoryItem | null>(null);
  const [detail, setDetail] = useState<InventoryItem | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [itemsRes, allocRes, purchRes, ledgerRes, wastageRes, roomsRes, summaryRes] =
        await Promise.all([
          api.get("/inventory/items"),
          api.get("/inventory/allocations", { params: { status: "all" } }),
          api.get("/inventory/procurement"),
          api.get("/inventory/stock-ledger"),
          api.get("/inventory/wastage"),
          api.get("/inventory/rooms").catch(() => ({ data: { data: [] } })),
          api.get("/inventory/summary"),
        ]);
      setItems(itemsRes.data.data ?? []);
      setAllocations(allocRes.data.data ?? []);
      setPurchases(purchRes.data.data ?? []);
      setLedger(ledgerRes.data.data ?? []);
      setWastage(wastageRes.data.data?.entries ?? []);
      setWastageMonthTotal(wastageRes.data.data?.month_total_cost ?? 0);
      setRooms(roomsRes.data.data ?? []);
      setSummary(summaryRes.data.data ?? null);
    } catch (e) {
      setError(errMsg(e, "Could not load inventory. Is the backend running on port 5001?"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openDetail = async (item: InventoryItem) => {
    setSelected(item);
    setDetail(null);
    setAudit([]);
    try {
      const [detailRes, auditRes] = await Promise.all([
        api.get(`/inventory/items/${item.id}`),
        api.get("/audit", { params: { entity: "inventory_item", entity_id: item.id } })
          .catch(() => ({ data: { data: [] } })),
      ]);
      setDetail(detailRes.data.data);
      const auditData = auditRes.data.data;
      setAudit(Array.isArray(auditData) ? auditData : auditData?.entries ?? []);
    } catch {
      setDetail(item);
    }
  };

  const assets = items.filter((i) => i.item_type !== "consumable");
  const consumables = items.filter((i) => i.item_type === "consumable");

  return (
    <div>
      <Breadcrumbs items={[{ label: "Dashboard", href: "/dashboard" }, { label: "Inventory" }]} />
      <PageHeader
        eyebrow="Operations"
        title="Inventory & Assets"
        subtitle="Asset register, consumable stock, purchase workflow and wastage — every movement is ledgered."
        illustration="inventory"
        actions={
          <Link href="/dashboard/inventory/new" className="btn-primary">
            <Plus size={16} aria-hidden /> Add item
          </Link>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <KpiStrip kpis={[
            {
              label: "Total assets", value: summary?.total_assets ?? "—",
              sub: `${summary?.asset_types ?? 0} asset types`,
              icon: <Boxes size={16} className="text-accent-600" aria-hidden />,
            },
            {
              label: "In rooms", value: summary?.in_rooms ?? "—",
              sub: `${summary?.in_maintenance ?? 0} in maintenance`,
              icon: <DoorOpen size={16} className="text-blue2-600" aria-hidden />,
            },
            {
              label: "Low-stock items", value: summary?.low_stock_items ?? "—",
              sub: "At or below reorder level",
              icon: <TriangleAlert size={16} className="text-rose2-600" aria-hidden />,
            },
            {
              label: "Stock value", value: summary ? inr(summary.stock_value) : "—",
              sub: `${summary?.pending_purchases ?? 0} purchases in progress`,
              icon: <Wallet size={16} className="text-green2-600" aria-hidden />,
            },
          ]} />

          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              { key: "assets", label: "Assets", count: assets.length },
              { key: "consumables", label: "Consumables", count: consumables.length },
              { key: "purchases", label: "Purchases", count: purchases.filter((p) => ["requested", "pending", "approved", "ordered"].includes(p.status)).length },
              { key: "wastage", label: "Wastage", count: wastage.length },
            ]}
          />

          {loading ? (
            <div className="card p-5" aria-busy="true">
              {[1, 2, 3, 4, 5].map((i) => <div key={i} className="skeleton mb-3 h-5 w-full" />)}
            </div>
          ) : tab === "assets" ? (
            <AssetsTab items={items} allocations={allocations} rooms={rooms}
              onChanged={load} onSelect={openDetail} />
          ) : tab === "consumables" ? (
            <ConsumablesTab items={items} ledger={ledger} onChanged={load} />
          ) : tab === "purchases" ? (
            <PurchasesTab items={items} purchases={purchases} onChanged={load} />
          ) : (
            <WastageTab items={items} entries={wastage}
              monthTotal={wastageMonthTotal} onChanged={load} />
          )}
        </>
      )}

      {selected && (
        <div className="fixed inset-0 z-40 flex justify-end bg-black/30" role="dialog"
          aria-label={`${selected.name} details`} onClick={() => setSelected(null)}>
          <aside className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-textPrimary">{selected.name}</h2>
                <p className="text-sm text-textSecondary">
                  {selected.category} · {titleCase(selected.item_type)}
                  {selected.asset_tag ? ` · Tag ${selected.asset_tag}` : ""}
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)} aria-label="Close details">
                <X size={16} aria-hidden />
              </Button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              {([
                ["Total", detail?.total_quantity ?? selected.total_quantity],
                ["In rooms", detail?.in_use_quantity ?? selected.in_use_quantity],
                ["Available", detail?.available_quantity ?? selected.available_quantity],
              ] as [string, number][]).map(([label, value]) => (
                <div key={label} className="rounded-xl bg-muted px-2 py-3">
                  <p className="font-display text-lg font-extrabold text-textPrimary">{value}</p>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-textSecondary">
              <Badge accent="teal">{titleCase(detail?.condition ?? selected.condition)}</Badge>
              <span>Unit price {inr(selected.unit_price)} · Value {inr((detail?.total_quantity ?? selected.total_quantity) * selected.unit_price)}</span>
              {selected.location && <span>· {selected.location}</span>}
            </p>

            <h3 className="mb-2 mt-6 flex items-center gap-2 font-display text-base font-bold text-textPrimary">
              <Package size={16} aria-hidden /> Allocation history
            </h3>
            {!detail ? (
              <div className="skeleton h-16 w-full" />
            ) : (detail.allocations ?? []).length === 0 ? (
              <p className="text-sm text-textSecondary">Never allocated — this item is in storage.</p>
            ) : (
              <ul className="space-y-2">
                {(detail.allocations ?? []).map((a) => (
                  <li key={a.id} className="rounded-xl border border-border px-3.5 py-2.5 text-sm">
                    <span className="font-semibold text-textPrimary">
                      {a.quantity} × Room {a.room_number}
                    </span>
                    {a.allocated_to && <span className="text-textSecondary"> · {a.allocated_to}</span>}
                    <span className="block text-xs text-textSecondary">
                      {a.status === "active"
                        ? `Allocated ${fmtDateTime(a.created_at)}`
                        : `Returned ${fmtDateTime(a.returned_at)}`}
                      {a.notes ? ` · ${a.notes}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {(detail?.ledger ?? []).length > 0 && (
              <>
                <h3 className="mb-2 mt-6 font-display text-base font-bold text-textPrimary">Stock movements</h3>
                <ul className="space-y-2">
                  {(detail?.ledger ?? []).slice(0, 10).map((e) => (
                    <li key={e.id} className="rounded-xl border border-border px-3.5 py-2.5 text-sm">
                      <span className="font-semibold text-textPrimary">
                        {titleCase(e.entry_type)} {e.quantity >= 0 ? "+" : ""}{e.quantity}
                      </span>
                      <span className="block text-xs text-textSecondary">
                        {fmtDateTime(e.created_at)} · balance {e.balance_after}
                        {e.reason ? ` · ${e.reason}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}

            <h3 className="mb-3 mt-6 font-display text-base font-bold text-textPrimary">Activity</h3>
            <AuditTimeline entries={audit} />
          </aside>
        </div>
      )}
    </div>
  );
}
