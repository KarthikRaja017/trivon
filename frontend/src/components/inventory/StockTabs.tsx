"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDownToLine, ArrowUpFromLine, Plus, Trash2 } from "lucide-react";
import api from "../../lib/axios";
import { inr, fmtDateTime, titleCase } from "../../lib/format";
import { Button, Badge } from "../ui/primitives";
import { DataTable, StatusPill, Field } from "../ui/industrial";
import {
  errMsg, type InventoryItem, type LedgerEntry, type Procurement,
} from "./types";

/* ---------------- Consumables + stock ledger ---------------- */

export function ConsumablesTab({
  items, ledger, onChanged,
}: {
  items: InventoryItem[];
  ledger: LedgerEntry[];
  onChanged: () => void;
}) {
  const consumables = items.filter((i) => i.item_type === "consumable");
  const [form, setForm] = useState<{ itemId: string; direction: "in" | "out"; qty: number; reason: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!form) return;
    if (!form.reason.trim()) { setError("A reason is required for every stock movement."); return; }
    setBusy(true); setError(null);
    try {
      await api.post(`/inventory/items/${form.itemId}/adjust-stock`, {
        direction: form.direction, quantity: form.qty, reason: form.reason,
      });
      setForm(null);
      onChanged();
    } catch (e) {
      setError(errMsg(e, "Stock update failed."));
    } finally { setBusy(false); }
  };

  return (
    <div>
      {form && (
        <section className="card mb-4 px-5 py-4" aria-label="Stock movement">
          <h3 className="font-display text-base font-bold text-textPrimary">
            Stock {form.direction} — {consumables.find((c) => c.id === form.itemId)?.name}
          </h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Quantity" required>
              <input className="input" type="number" min={1} value={form.qty}
                onChange={(e) => setForm({ ...form, qty: Math.max(1, Number(e.target.value) || 1) })} />
            </Field>
            <Field label="Reason" required hint="e.g. Kitchen issue, vendor delivery, monthly count">
              <input className="input" value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            </Field>
          </div>
          {error && <p className="field-error mt-2" role="alert">{error}</p>}
          <div className="mt-4 flex gap-2">
            <Button loading={busy} onClick={submit}>Record stock {form.direction}</Button>
            <Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button>
          </div>
        </section>
      )}

      <DataTable<InventoryItem>
        rows={consumables}
        exportName="trivon-consumables.csv"
        searchKeys={(r) => `${r.name} ${r.category}`}
        filters={[{
          key: "status", label: "Stock",
          options: [
            { value: "in_stock", label: "In stock" },
            { value: "low_stock", label: "Low stock" },
            { value: "out_of_stock", label: "Out of stock" },
          ],
        }]}
        filterFn={(r, active) => !active.status || r.status === active.status}
        emptyTitle="No consumables yet"
        emptyMessage="Add groceries, cleaning supplies and toiletries as consumables to track stock in/out."
        toolbarExtra={
          <Link href="/dashboard/inventory/new?type=consumable" className="btn-secondary btn-sm">
            <Plus size={14} aria-hidden /> Add consumable
          </Link>
        }
        columns={[
          {
            key: "name", header: "Item", sortable: true,
            render: (r) => (
              <span>
                <span className="font-semibold text-textPrimary">{r.name}</span>
                <span className="block text-xs text-textSecondary">{r.category} · {inr(r.unit_price)}/{r.unit}</span>
              </span>
            ),
          },
          {
            key: "total_quantity", header: "On hand", sortable: true,
            render: (r) => (
              <span className="font-semibold">
                {r.total_quantity} {r.unit}
                {r.status !== "in_stock" && (
                  <Badge accent="rose" className="ml-2">
                    {r.status === "out_of_stock" ? "Out of stock" : "Low stock — reorder"}
                  </Badge>
                )}
              </span>
            ),
          },
          { key: "min_threshold", header: "Reorder level", render: (r) => `${r.min_threshold} ${r.unit}` },
          { key: "stock_value", header: "Value", value: (r) => r.total_quantity * r.unit_price, render: (r) => inr(r.total_quantity * r.unit_price) },
          { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} /> },
          {
            key: "actions", header: "Stock movement",
            render: (r) => (
              <span className="flex gap-1.5">
                <Button size="sm" variant="secondary"
                  onClick={() => { setForm({ itemId: r.id, direction: "in", qty: 1, reason: "" }); setError(null); }}>
                  <ArrowDownToLine size={13} aria-hidden /> In
                </Button>
                <Button size="sm" variant="ghost" disabled={r.total_quantity <= 0}
                  onClick={() => { setForm({ itemId: r.id, direction: "out", qty: 1, reason: "" }); setError(null); }}>
                  <ArrowUpFromLine size={13} aria-hidden /> Out
                </Button>
              </span>
            ),
          },
        ]}
      />

      <h3 className="mb-3 mt-6 font-display text-base font-bold text-textPrimary">Stock ledger</h3>
      <DataTable<LedgerEntry>
        rows={ledger}
        exportName="trivon-stock-ledger.csv"
        searchKeys={(r) => `${r.item_name} ${r.reason ?? ""} ${r.entry_type}`}
        emptyTitle="No stock movements yet"
        emptyMessage="Every stock in/out, purchase receipt and wastage entry is recorded here with its reason."
        columns={[
          { key: "created_at", header: "When", sortable: true, render: (r) => fmtDateTime(r.created_at) },
          { key: "item_name", header: "Item" },
          { key: "entry_type", header: "Movement", render: (r) => <StatusPill status={r.entry_type} /> },
          {
            key: "quantity", header: "Qty", sortable: true,
            render: (r) => (
              <span className={r.quantity >= 0 ? "font-semibold text-green2-600" : "font-semibold text-rose2-600"}>
                {r.quantity >= 0 ? "+" : ""}{r.quantity} {r.unit}
              </span>
            ),
          },
          { key: "balance_after", header: "Balance after" },
          { key: "reason", header: "Reason", render: (r) => r.reason || "—" },
          { key: "created_by_name", header: "By", render: (r) => r.created_by_name || "—" },
        ]}
      />
    </div>
  );
}

/* ---------------- Purchases / procurement workflow ---------------- */

const NEXT: Record<string, { status: string; label: string }[]> = {
  requested: [
    { status: "approved", label: "Approve" },
    { status: "rejected", label: "Reject" },
  ],
  pending: [
    { status: "approved", label: "Approve" },
    { status: "rejected", label: "Reject" },
  ],
  approved: [{ status: "ordered", label: "Mark ordered" }],
  ordered: [{ status: "received", label: "Mark received (adds stock)" }],
};

export function PurchasesTab({
  items, purchases, onChanged,
}: {
  items: InventoryItem[];
  purchases: Procurement[];
  onChanged: () => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [vendor, setVendor] = useState("");
  const [expected, setExpected] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!itemId) { setError("Choose the item to purchase."); return; }
    setBusy(true); setError(null);
    try {
      await api.post("/inventory/procurement", {
        inventory_item_id: itemId, quantity: qty, unit_price: unitPrice,
        vendor_name: vendor || null, expected_date: expected || null, notes: notes || null,
      });
      setShowForm(false);
      onChanged();
    } catch (e) {
      setError(errMsg(e, "Could not create purchase request."));
    } finally { setBusy(false); }
  };

  const transition = async (p: Procurement, status: string) => {
    setError(null);
    try {
      await api.put(`/inventory/procurement/${p.id}`, { status });
      onChanged();
    } catch (e) {
      setError(errMsg(e, "Status update failed."));
    }
  };

  return (
    <div>
      {error && !showForm && (
        <p className="mb-3 rounded-xl bg-rose2-50 px-4 py-2.5 text-sm font-medium text-rose2-600" role="alert">{error}</p>
      )}
      {showForm && (
        <section className="card mb-4 px-5 py-4" aria-label="New purchase request">
          <h3 className="font-display text-base font-bold text-textPrimary">New purchase request</h3>
          <p className="mt-0.5 text-sm text-textSecondary">
            Flow: requested → approved → ordered → received. Stock is added only when received.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Item" required>
              <select className="input" value={itemId} onChange={(e) => {
                setItemId(e.target.value);
                const it = items.find((i) => i.id === e.target.value);
                if (it) setUnitPrice(it.unit_price);
              }}>
                <option value="">Select item…</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} ({titleCase(i.item_type)}, on hand {i.total_quantity})</option>
                ))}
              </select>
            </Field>
            <Field label="Quantity" required>
              <input className="input" type="number" min={1} value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
            </Field>
            <Field label="Unit price (₹)" required>
              <input className="input" type="number" min={0} value={unitPrice}
                onChange={(e) => setUnitPrice(Math.max(0, Number(e.target.value) || 0))} />
            </Field>
            <Field label="Vendor">
              <input className="input" value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Supplier name" />
            </Field>
            <Field label="Expected date">
              <input className="input" type="date" value={expected} onChange={(e) => setExpected(e.target.value)} />
            </Field>
            <Field label="Notes">
              <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
          <p className="mt-3 text-sm text-textSecondary">Estimated total: <strong className="text-textPrimary">{inr(qty * unitPrice)}</strong></p>
          {error && <p className="field-error mt-2" role="alert">{error}</p>}
          <div className="mt-4 flex gap-2">
            <Button loading={busy} onClick={submit}>Submit request</Button>
            <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </section>
      )}

      <DataTable<Procurement>
        rows={purchases}
        exportName="trivon-purchases.csv"
        searchKeys={(r) => `${r.item_name} ${r.vendor_name ?? ""} ${r.status}`}
        filters={[{
          key: "status", label: "Status",
          options: ["requested", "approved", "ordered", "received", "rejected", "cancelled"]
            .map((s) => ({ value: s, label: titleCase(s) })),
        }]}
        filterFn={(r, active) => !active.status || r.status === active.status || (active.status === "requested" && r.status === "pending")}
        emptyTitle="No purchase requests"
        emptyMessage="Raise a request when stock runs low; approvals and receipts are tracked here."
        toolbarExtra={
          <Button size="sm" onClick={() => setShowForm((v) => !v)}>
            <Plus size={14} aria-hidden /> New purchase
          </Button>
        }
        columns={[
          { key: "item_name", header: "Item", sortable: true },
          { key: "quantity", header: "Qty" },
          { key: "unit_price", header: "Unit price", render: (r) => inr(r.unit_price) },
          { key: "total_price", header: "Total", sortable: true, render: (r) => inr(r.total_price) },
          { key: "vendor_name", header: "Vendor", render: (r) => r.vendor_name || "—" },
          { key: "expected_date", header: "Expected", render: (r) => r.expected_date || "—" },
          { key: "created_at", header: "Requested", render: (r) => fmtDateTime(r.created_at) },
          { key: "status", header: "Status", render: (r) => <StatusPill status={r.status === "pending" ? "requested" : r.status} /> },
          {
            key: "actions", header: "Next step",
            render: (r) => (
              <span className="flex flex-wrap gap-1.5">
                {(NEXT[r.status] ?? []).map((n) => (
                  <Button key={n.status} size="sm"
                    variant={n.status === "rejected" ? "ghost" : "secondary"}
                    onClick={() => transition(r, n.status)}>
                    {n.label}
                  </Button>
                ))}
                {!NEXT[r.status] && <span className="text-xs text-textMuted">Closed</span>}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

/* ---------------- Wastage ---------------- */

export function WastageTab({
  items, entries, monthTotal, onChanged,
}: {
  items: InventoryItem[];
  entries: LedgerEntry[];
  monthTotal: number;
  onChanged: () => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [itemId, setItemId] = useState("");
  const [qty, setQty] = useState(1);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selected = useMemo(() => items.find((i) => i.id === itemId), [items, itemId]);

  const submit = async () => {
    if (!itemId) { setError("Choose the wasted item."); return; }
    if (!reason.trim()) { setError("A wastage reason is required."); return; }
    setBusy(true); setError(null);
    try {
      await api.post("/inventory/wastage", {
        inventory_item_id: itemId, quantity: qty, reason,
      });
      setShowForm(false); setReason("");
      onChanged();
    } catch (e) {
      setError(errMsg(e, "Could not log wastage."));
    } finally { setBusy(false); }
  };

  return (
    <div>
      <div className="card mb-4 flex flex-wrap items-center gap-4 px-5 py-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">Wastage cost this month</p>
          <p className="font-display text-2xl font-extrabold text-textPrimary">{inr(monthTotal)}</p>
        </div>
        <p className="max-w-md text-sm text-textSecondary">
          Costed at each item&apos;s unit price. Logging wastage reduces stock and writes a ledger entry.
        </p>
        <Button className="ml-auto" onClick={() => setShowForm((v) => !v)}>
          <Trash2 size={15} aria-hidden /> Log wastage
        </Button>
      </div>

      {showForm && (
        <section className="card mb-4 px-5 py-4" aria-label="Log wastage">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Item" required>
              <select className="input" value={itemId} onChange={(e) => setItemId(e.target.value)}>
                <option value="">Select item…</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} (on hand {i.total_quantity} {i.unit})</option>
                ))}
              </select>
            </Field>
            <Field label="Quantity wasted" required
              hint={selected ? `Cost impact ≈ ${inr(qty * selected.unit_price)}` : undefined}>
              <input className="input" type="number" min={1} value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
            </Field>
            <Field label="Reason" required hint="e.g. Spoiled, expired, broken in kitchen">
              <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
            </Field>
          </div>
          {error && <p className="field-error mt-2" role="alert">{error}</p>}
          <div className="mt-4 flex gap-2">
            <Button loading={busy} onClick={submit}>Log wastage</Button>
            <Button variant="secondary" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </section>
      )}

      <DataTable<LedgerEntry>
        rows={entries}
        exportName="trivon-wastage.csv"
        searchKeys={(r) => `${r.item_name} ${r.reason ?? ""}`}
        emptyTitle="No wastage logged"
        emptyMessage="Spoiled food, expired stock and breakages will appear here with their cost."
        columns={[
          { key: "created_at", header: "When", sortable: true, render: (r) => fmtDateTime(r.created_at) },
          { key: "item_name", header: "Item" },
          { key: "quantity", header: "Qty wasted", render: (r) => `${Math.abs(r.quantity)} ${r.unit}` },
          { key: "reason", header: "Reason", render: (r) => r.reason || "—" },
          { key: "total_cost", header: "Cost", sortable: true, render: (r) => inr(r.total_cost) },
          { key: "created_by_name", header: "Logged by", render: (r) => r.created_by_name || "—" },
        ]}
      />
    </div>
  );
}
