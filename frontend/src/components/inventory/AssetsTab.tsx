"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, PackageCheck, Undo2, Wrench } from "lucide-react";
import api from "../../lib/axios";
import { inr, titleCase } from "../../lib/format";
import { Button, Badge } from "../ui/primitives";
import { DataTable, StatusPill, Field } from "../ui/industrial";
import { errMsg, type Allocation, type InventoryItem, type RoomOption } from "./types";

interface AssetRow extends InventoryItem {
  room_label: string;
  allocated_label: string;
}

export default function AssetsTab({
  items, allocations, rooms, onChanged, onSelect,
}: {
  items: InventoryItem[];
  allocations: Allocation[];
  rooms: RoomOption[];
  onChanged: () => void;
  onSelect: (item: InventoryItem) => void;
}) {
  const [action, setAction] = useState<null | { kind: "allocate" | "return" | "damage"; item: InventoryItem }>(null);
  const [roomId, setRoomId] = useState("");
  const [qty, setQty] = useState(1);
  const [allocatedTo, setAllocatedTo] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rows: AssetRow[] = useMemo(
    () =>
      items
        .filter((i) => i.item_type !== "consumable")
        .map((i) => {
          const active = allocations.filter(
            (a) => a.inventory_item_id === i.id && a.status === "active"
          );
          return {
            ...i,
            room_label: active.length
              ? active.map((a) => `${a.room_number} (${a.quantity})`).join(", ")
              : i.location || "Storage",
            allocated_label:
              active.map((a) => a.allocated_to).filter(Boolean).join(", ") || "—",
          };
        }),
    [items, allocations]
  );

  const roomOptions = useMemo(
    () => Array.from(new Set(rows.flatMap((r) => r.room_label.split(", ").map((s) => s.replace(/ \(\d+\)$/, "")))))
      .sort()
      .map((r) => ({ value: r, label: r })),
    [rows]
  );

  const openAction = (kind: "allocate" | "return" | "damage", item: InventoryItem) => {
    setAction({ kind, item });
    setQty(1);
    setNotes("");
    setAllocatedTo("");
    setError(null);
    const active = allocations.find(
      (a) => a.inventory_item_id === item.id && a.status === "active"
    );
    setRoomId(kind === "allocate" ? rooms[0]?.id ?? "" : active?.room_id ?? "");
  };

  const submit = async () => {
    if (!action) return;
    setBusy(true);
    setError(null);
    try {
      const body = {
        inventory_item_id: action.item.id,
        room_id: roomId || null,
        quantity: qty,
        notes: notes || null,
        allocated_to: allocatedTo || null,
      };
      const url =
        action.kind === "allocate"
          ? "/inventory/allocate"
          : action.kind === "return"
            ? "/inventory/deallocate"
            : "/inventory/damage";
      await api.post(url, body);
      setAction(null);
      onChanged();
    } catch (e) {
      setError(errMsg(e, "Action failed. Please retry."));
    } finally {
      setBusy(false);
    }
  };

  const repair = async (item: InventoryItem) => {
    try {
      await api.post("/inventory/repair", {
        inventory_item_id: item.id,
        quantity: item.maintenance_quantity,
      });
      onChanged();
    } catch (e) {
      setError(errMsg(e, "Repair update failed."));
    }
  };

  return (
    <div>
      {error && !action && (
        <p className="mb-3 rounded-xl bg-rose2-50 px-4 py-2.5 text-sm font-medium text-rose2-600" role="alert">{error}</p>
      )}

      {action && (
        <section className="card mb-4 px-5 py-4" aria-label={`${action.kind} asset`}>
          <h3 className="font-display text-base font-bold text-textPrimary">
            {action.kind === "allocate" ? "Allocate" : action.kind === "return" ? "Return" : "Log damage"} — {action.item.name}
          </h3>
          <p className="mt-0.5 text-sm text-textSecondary">
            Available in storage: {action.item.available_quantity} · In rooms: {action.item.in_use_quantity} · Maintenance: {action.item.maintenance_quantity}
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <Field label={action.kind === "damage" ? "From room (blank = storage)" : "Room"}>
              <select className="input" value={roomId} onChange={(e) => setRoomId(e.target.value)}>
                <option value="">Common Area / Storage</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>Room {r.room_number} · Floor {r.floor}</option>
                ))}
              </select>
            </Field>
            <Field label="Quantity" required>
              <input className="input" type="number" min={1} value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
            </Field>
            {action.kind === "allocate" && (
              <Field label="Allocated to (person)">
                <input className="input" value={allocatedTo} placeholder="e.g. Resident name"
                  onChange={(e) => setAllocatedTo(e.target.value)} />
              </Field>
            )}
            <Field label={action.kind === "damage" ? "Damage note" : "Notes"}>
              <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)}
                placeholder={action.kind === "damage" ? "What is broken?" : "Optional"} />
            </Field>
          </div>
          {error && <p className="field-error mt-2" role="alert">{error}</p>}
          <div className="mt-4 flex gap-2">
            <Button loading={busy} onClick={submit}>
              {action.kind === "allocate" ? "Allocate asset" : action.kind === "return" ? "Confirm return" : "Log damage"}
            </Button>
            <Button variant="secondary" onClick={() => setAction(null)}>Cancel</Button>
          </div>
        </section>
      )}

      <DataTable<AssetRow>
        rows={rows}
        exportName="trivon-asset-register.csv"
        searchKeys={(r) => `${r.name} ${r.asset_tag ?? ""} ${r.category} ${r.room_label} ${r.allocated_label}`}
        filters={[
          { key: "room", label: "Room", options: roomOptions },
          {
            key: "condition", label: "Condition",
            options: ["good", "fair", "damaged", "under_repair"].map((c) => ({ value: c, label: titleCase(c) })),
          },
          {
            key: "status", label: "Stock",
            options: [
              { value: "in_stock", label: "In stock" },
              { value: "low_stock", label: "Low stock" },
              { value: "out_of_stock", label: "Out of stock" },
            ],
          },
        ]}
        filterFn={(r, active) =>
          (!active.room || r.room_label.includes(active.room)) &&
          (!active.condition || r.condition === active.condition) &&
          (!active.status || r.status === active.status)
        }
        emptyTitle="No assets yet"
        emptyMessage="Add beds, fans, furniture and appliances to build the asset register."
        columns={[
          {
            key: "name", header: "Asset", sortable: true,
            render: (r) => (
              <button className="text-left" onClick={() => onSelect(r)}>
                <span className="font-semibold text-textPrimary hover:text-primary-700">{r.name}</span>
                <span className="block text-xs text-textSecondary">{r.category} · {inr(r.unit_price)}/unit</span>
              </button>
            ),
          },
          { key: "asset_tag", header: "Tag", render: (r) => r.asset_tag || "—" },
          { key: "room_label", header: "Room / Location" },
          {
            key: "condition", header: "Condition",
            render: (r) => (
              <Badge accent={r.condition === "good" ? "green" : r.condition === "fair" ? "amber" : "rose"} dot>
                {titleCase(r.condition)}
              </Badge>
            ),
          },
          {
            key: "quantity", header: "Qty (total / in rooms / free)", sortable: true,
            value: (r) => r.total_quantity,
            render: (r) => `${r.total_quantity} / ${r.in_use_quantity} / ${r.available_quantity}`,
          },
          { key: "allocated_label", header: "Allocated to" },
          { key: "status", header: "Status", render: (r) => <StatusPill status={r.status} /> },
          {
            key: "actions", header: "Actions",
            render: (r) => (
              <span className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="secondary" disabled={r.available_quantity <= 0}
                  onClick={() => openAction("allocate", r)}>
                  <PackageCheck size={13} aria-hidden /> Allocate
                </Button>
                <Button size="sm" variant="ghost" disabled={r.in_use_quantity <= 0}
                  onClick={() => openAction("return", r)}>
                  <Undo2 size={13} aria-hidden /> Return
                </Button>
                <Button size="sm" variant="ghost" onClick={() => openAction("damage", r)}>
                  <AlertTriangle size={13} aria-hidden /> Damage
                </Button>
                {r.maintenance_quantity > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => repair(r)}>
                    <Wrench size={13} aria-hidden /> Repaired ({r.maintenance_quantity})
                  </Button>
                )}
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}
