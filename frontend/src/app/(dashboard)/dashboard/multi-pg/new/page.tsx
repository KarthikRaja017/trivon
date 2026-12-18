"use client";

/** Add property: setup form creating a PG for the owner, optionally
 * generating room rows from floors/rooms/beds. */
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2 } from "lucide-react";
import api from "../../../../../lib/axios";
import { usePGStore } from "../../../../../store/pgStore";
import { Button, PageHeader } from "../../../../../components/ui/primitives";
import { Breadcrumbs, Field, FormSection } from "../../../../../components/ui/industrial";
import { errMsg } from "../../../../../components/dashboard/types";

export default function NewPropertyPage() {
  const router = useRouter();
  const { setPG } = usePGStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "", address: "", city: "", pincode: "",
    total_floors: 1, total_rooms: 10, total_beds: 20,
    default_monthly_rent: 8000, amenities: "", generate_rooms: true,
  });

  const bedsPerRoom = form.total_rooms > 0
    ? Math.max(1, Math.ceil(form.total_beds / form.total_rooms)) : 0;

  const submit = async () => {
    setBusy(true); setError(null);
    try {
      const res = await api.post("/portfolio", {
        name: form.name.trim(), address: form.address.trim(),
        city: form.city.trim(), pincode: form.pincode.trim(),
        total_floors: form.total_floors, total_rooms: form.total_rooms,
        total_beds: form.total_beds, default_monthly_rent: form.default_monthly_rent,
        amenities: form.amenities.split(",").map((a) => a.trim()).filter(Boolean),
        generate_rooms: form.generate_rooms,
      });
      const pg = res.data.data;
      await api.post("/portfolio/select", { pg_id: pg.id }).catch(() => undefined);
      setPG(pg);
      router.push(`/dashboard/multi-pg/${pg.id}`);
    } catch (e) {
      setError(errMsg(e, "Could not create the property. Check the form and try again."));
    } finally { setBusy(false); }
  };

  const valid = form.name.trim() && form.address.trim() && form.city.trim() &&
    form.pincode.trim().length >= 6 && form.total_floors >= 1 &&
    form.total_rooms >= 0 && form.total_beds >= 0;

  return (
    <div>
      <Breadcrumbs items={[
        { label: "Home", href: "/dashboard" },
        { label: "Multi-PG", href: "/dashboard/multi-pg" },
        { label: "Add property" },
      ]} />
      <PageHeader title="Add property" illustration="portfolio"
        subtitle="Set up a new PG. It starts on the 30-day free trial; no payment is taken." />

      {error && (
        <p className="mb-4 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm font-medium text-textPrimary" role="alert">
          {error}
        </p>
      )}

      <FormSection title="Property" description="Name and address residents will see.">
        <Field label="Property name" required>
          <input className="input" value={form.name} placeholder="e.g. Sunrise PG, Anna Nagar"
            onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </Field>
        <Field label="City" required>
          <input className="input" value={form.city} placeholder="Chennai"
            onChange={(e) => setForm({ ...form, city: e.target.value })} />
        </Field>
        <Field label="Address" required full>
          <textarea className="input" rows={2} value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </Field>
        <Field label="Pincode" required>
          <input className="input" value={form.pincode} inputMode="numeric" maxLength={6}
            onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, "") })} />
        </Field>
        <Field label="Amenities" hint="Comma separated">
          <input className="input" value={form.amenities} placeholder="WiFi, Food, Laundry"
            onChange={(e) => setForm({ ...form, amenities: e.target.value })} />
        </Field>
      </FormSection>

      <FormSection title="Layout"
        description={form.generate_rooms && form.total_rooms > 0
          ? `Trivon will create ${form.total_rooms} rooms across ${form.total_floors} floor(s), ${bedsPerRoom} bed(s) each. You can edit rooms later.`
          : "Declared capacity only — add rooms later from the Rooms module."}>
        <Field label="Floors" required>
          <input type="number" min={1} max={50} className="input" value={form.total_floors}
            onChange={(e) => setForm({ ...form, total_floors: Number(e.target.value) })} />
        </Field>
        <Field label="Rooms" required>
          <input type="number" min={0} max={500} className="input" value={form.total_rooms}
            onChange={(e) => setForm({ ...form, total_rooms: Number(e.target.value) })} />
        </Field>
        <Field label="Beds" required>
          <input type="number" min={0} max={2000} className="input" value={form.total_beds}
            onChange={(e) => setForm({ ...form, total_beds: Number(e.target.value) })} />
        </Field>
        <Field label="Default monthly rent per bed (₹)">
          <input type="number" min={0} className="input" value={form.default_monthly_rent}
            onChange={(e) => setForm({ ...form, default_monthly_rent: Number(e.target.value) })} />
        </Field>
        <label className="flex items-center gap-2 text-sm font-medium text-textPrimary sm:col-span-2">
          <input type="checkbox" checked={form.generate_rooms}
            onChange={(e) => setForm({ ...form, generate_rooms: e.target.checked })} />
          Generate room rows now from this layout
        </label>
      </FormSection>

      <div className="flex flex-wrap gap-2">
        <Button loading={busy} disabled={!valid} onClick={submit}>
          <Building2 size={16} aria-hidden /> Create property
        </Button>
        <Link href="/dashboard/multi-pg" className="btn-secondary">Cancel</Link>
      </div>
    </div>
  );
}
