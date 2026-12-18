"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import api from "../../../../../lib/axios";
import { inr } from "../../../../../lib/format";
import { PageHeader, Button } from "../../../../../components/ui/primitives";
import { Breadcrumbs, FormSection, Field } from "../../../../../components/ui/industrial";
import { CATEGORIES, errMsg } from "../../../../../components/inventory/types";

function NewItemForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [itemType, setItemType] = useState<"asset" | "consumable">(
    params.get("type") === "consumable" ? "consumable" : "asset"
  );
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Furniture");
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState(0);
  const [minThreshold, setMinThreshold] = useState(5);
  const [location, setLocation] = useState("");
  const [assetTag, setAssetTag] = useState("");
  const [condition, setCondition] = useState("good");
  const [unit, setUnit] = useState("pcs");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Item name is required.";
    if (quantity < 0) errs.quantity = "Quantity cannot be negative.";
    if (unitPrice < 0) errs.unitPrice = "Unit price cannot be negative.";
    if (minThreshold < 0) errs.minThreshold = "Reorder level cannot be negative.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setSubmitError(null);
    try {
      await api.post("/inventory/items", {
        name: name.trim(),
        category,
        item_type: itemType,
        total_quantity: quantity,
        unit_price: unitPrice,
        min_threshold: minThreshold,
        location: location.trim() || null,
        asset_tag: itemType === "asset" ? assetTag.trim() || null : null,
        condition: itemType === "asset" ? condition : "good",
        unit,
      });
      router.push("/dashboard/inventory");
    } catch (e) {
      setSubmitError(errMsg(e, "Could not add the item. Please retry."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Breadcrumbs items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Inventory", href: "/dashboard/inventory" },
        { label: "Add item" },
      ]} />
      <PageHeader
        eyebrow="Inventory"
        title="Add inventory item"
        subtitle="Assets are allocated to rooms; consumables are tracked with stock in/out and a reorder level."
        illustration="inventory"
      />

      <FormSection title="Item type" description="This decides which register the item appears in.">
        <div className="flex gap-2 sm:col-span-2" role="radiogroup" aria-label="Item type">
          {(["asset", "consumable"] as const).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={itemType === t}
              onClick={() => setItemType(t)}
              className={`rounded-xl border px-4 py-2.5 text-sm font-semibold capitalize transition-colors ${
                itemType === t
                  ? "border-primary-500 bg-primary-50 text-primary-700"
                  : "border-border bg-white text-textSecondary hover:text-textPrimary"
              }`}>
              {t === "asset" ? "Asset (bed, fan, furniture…)" : "Consumable (rice, cleaning…)"}
            </button>
          ))}
        </div>
      </FormSection>

      <FormSection title="Details">
        <Field label="Item name" required error={errors.name}>
          <input className={`input ${errors.name ? "input-error" : ""}`} value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={itemType === "asset" ? "e.g. Single Bed with Mattress" : "e.g. Rice 25kg Bag"} />
        </Field>
        <Field label="Category" required>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label={itemType === "asset" ? "Total quantity" : "Opening stock"} required error={errors.quantity}>
          <input className="input" type="number" min={0} value={quantity}
            onChange={(e) => setQuantity(Number(e.target.value) || 0)} />
        </Field>
        <Field label="Unit">
          <select className="input" value={unit} onChange={(e) => setUnit(e.target.value)}>
            {["pcs", "kg", "litre", "pack", "set", "box"].map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </Field>
        <Field label="Unit price (₹)" error={errors.unitPrice}
          hint={`Stock value at opening: ${inr(quantity * unitPrice)}`}>
          <input className="input" type="number" min={0} value={unitPrice}
            onChange={(e) => setUnitPrice(Number(e.target.value) || 0)} />
        </Field>
        <Field label="Reorder level" error={errors.minThreshold}
          hint="Low-stock alert fires at or below this quantity.">
          <input className="input" type="number" min={0} value={minThreshold}
            onChange={(e) => setMinThreshold(Number(e.target.value) || 0)} />
        </Field>
        <Field label="Storage location">
          <input className="input" value={location} onChange={(e) => setLocation(e.target.value)}
            placeholder="e.g. Store room, Ground floor" />
        </Field>
        {itemType === "asset" && (
          <>
            <Field label="Asset tag" hint="Sticker/serial tag used in the register.">
              <input className="input" value={assetTag} onChange={(e) => setAssetTag(e.target.value)}
                placeholder="e.g. TRV-AST-0042" />
            </Field>
            <Field label="Condition">
              <select className="input" value={condition} onChange={(e) => setCondition(e.target.value)}>
                <option value="good">Good</option>
                <option value="fair">Fair</option>
                <option value="damaged">Damaged</option>
                <option value="under_repair">Under repair</option>
              </select>
            </Field>
          </>
        )}
      </FormSection>

      {submitError && (
        <p className="mb-4 rounded-xl bg-rose2-50 px-4 py-2.5 text-sm font-medium text-rose2-600" role="alert">
          {submitError}
        </p>
      )}
      <div className="flex gap-2">
        <Button loading={busy} onClick={submit}>Add item</Button>
        <Button variant="secondary" onClick={() => router.push("/dashboard/inventory")}>Cancel</Button>
      </div>
    </div>
  );
}

export default function NewInventoryItemPage() {
  return (
    <Suspense fallback={<div className="card p-5"><div className="skeleton h-6 w-48" /></div>}>
      <NewItemForm />
    </Suspense>
  );
}
