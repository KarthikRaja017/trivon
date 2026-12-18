"use client";

/** Add / edit room form page body with inline validation. */
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "../../lib/axios";
import { Button } from "../ui/primitives";
import { Field, FormSection } from "../ui/industrial";
import { apiError, type RoomRow } from "../residents/types";

const AMENITY_SUGGESTIONS = ["AC", "WiFi", "Attached bathroom", "Wardrobe", "Study table", "TV", "Geyser", "Balcony"];

export default function RoomForm({ existing }: { existing?: RoomRow }) {
  const router = useRouter();
  const [form, setForm] = useState({
    room_number: existing?.room_number ?? "",
    floor: String(existing?.floor ?? 1),
    room_type: existing?.room_type ?? "double",
    total_beds: String(existing?.total_beds ?? 2),
    monthly_rent: String(existing?.monthly_rent ?? ""),
    amenities: (existing?.amenities ?? []).join(", "),
    status: existing?.status ?? "available",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const set = (k: string, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const toggleAmenity = (a: string) => {
    const list = form.amenities.split(",").map((x) => x.trim()).filter(Boolean);
    set("amenities", (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]).join(", "));
  };

  const save = async () => {
    const e: Record<string, string> = {};
    if (!form.room_number.trim()) e.room_number = "Room number is required";
    if (!Number.isInteger(Number(form.floor))) e.floor = "Floor must be a whole number";
    const beds = Number(form.total_beds);
    if (!(beds >= 1)) e.total_beds = "Beds must be at least 1";
    if (existing && beds < existing.occupied_beds)
      e.total_beds = `Cannot go below ${existing.occupied_beds} occupied bed(s)`;
    if (!(Number(form.monthly_rent) > 0)) e.monthly_rent = "Rent must be greater than 0";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setSubmitError(null);
    const payload = {
      room_number: form.room_number.trim(),
      floor: Number(form.floor),
      room_type: form.room_type,
      total_beds: beds,
      monthly_rent: Number(form.monthly_rent),
      amenities: form.amenities.split(",").map((x) => x.trim()).filter(Boolean),
      status: form.status,
    };
    try {
      if (existing) {
        await api.put(`/rooms/room/${existing.id}`, payload);
        router.push(`/dashboard/rooms/${existing.id}`);
      } else {
        const res = await api.post("/rooms/room", payload);
        router.push(`/dashboard/rooms/${res.data.data.id}`);
      }
    } catch (err) { setSubmitError(apiError(err)); }
    finally { setBusy(false); }
  };

  const input = (k: keyof typeof form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className={`input ${errors[k] ? "input-error" : ""}`} value={form[k]}
      onChange={(e) => set(k, e.target.value)} {...props} />
  );

  return (
    <div>
      {submitError && (
        <div className="mb-4 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm" role="alert">
          {submitError}
        </div>
      )}
      <FormSection title="Room details"
        description={existing ? `Currently ${existing.occupied_beds}/${existing.total_beds} beds occupied.` : undefined}>
        <Field label="Room number" required error={errors.room_number}>{input("room_number", { placeholder: "101" })}</Field>
        <Field label="Floor" required error={errors.floor} hint="0 = ground floor">
          {input("floor", { type: "number" })}</Field>
        <Field label="Room type" required>
          <select className="input" value={form.room_type} onChange={(e) => set("room_type", e.target.value)}>
            <option value="single">Single</option>
            <option value="double">Double</option>
            <option value="triple">Triple</option>
            <option value="dormitory">Dormitory</option>
          </select>
        </Field>
        <Field label="Total beds" required error={errors.total_beds}>
          {input("total_beds", { type: "number", min: 1 })}</Field>
        <Field label="Monthly rent per bed (₹)" required error={errors.monthly_rent}>
          {input("monthly_rent", { type: "number", min: 0, placeholder: "8000" })}</Field>
        <Field label="Status">
          <select className="input" value={form.status} onChange={(e) => set("status", e.target.value)}>
            <option value="available">Available</option>
            <option value="maintenance">Maintenance</option>
            <option value="reserved">Reserved</option>
          </select>
        </Field>
        <Field label="Amenities" full hint="Comma-separated, or tap to toggle">
          {input("amenities", { placeholder: "AC, WiFi, Attached bathroom" })}
          <span className="mt-2 flex flex-wrap gap-1.5">
            {AMENITY_SUGGESTIONS.map((a) => {
              const active = form.amenities.split(",").map((x) => x.trim()).includes(a);
              return (
                <button key={a} type="button" onClick={() => toggleAmenity(a)}
                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${
                    active ? "border-primary-500 bg-primary-50 text-primary-700"
                           : "border-border bg-white text-textSecondary"}`}>
                  {a}
                </button>
              );
            })}
          </span>
        </Field>
      </FormSection>
      <div className="flex gap-2">
        <Link href={existing ? `/dashboard/rooms/${existing.id}` : "/dashboard/rooms"}>
          <Button variant="secondary">Cancel</Button></Link>
        <span className="ml-auto">
          <Button loading={busy} onClick={save}>{existing ? "Save room" : "Create room"}</Button>
        </span>
      </div>
    </div>
  );
}
