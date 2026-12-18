"use client";

/** Edit resident — profile fields only; room moves go through Transfer. */
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import api from "../../../../../../lib/axios";
import { Button, ErrorState, PageHeader } from "../../../../../../components/ui/primitives";
import { Breadcrumbs, Field, FormSection } from "../../../../../../components/ui/industrial";
import { apiError, type Resident360 } from "../../../../../../components/residents/types";

const FIELDS = [
  "name", "email", "phone", "purpose_of_stay", "company_or_college",
  "city_of_origin", "state_of_origin", "permanent_address",
  "id_proof_type", "id_proof_number",
  "emergency_contact_name", "emergency_contact_phone", "emergency_contact_relation",
  "monthly_rent", "security_deposit", "rent_due_date", "notes",
] as const;

export default function EditResidentPage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const [form, setForm] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get(`/residents/${id}`);
      const d: Resident360 = res.data.data;
      setName(d.user?.name ?? "");
      setForm({
        name: d.user?.name ?? "", email: d.user?.email ?? "", phone: d.user?.phone ?? "",
        purpose_of_stay: d.profile.purpose_of_stay,
        company_or_college: d.profile.company_or_college ?? "",
        city_of_origin: d.profile.city_of_origin, state_of_origin: d.profile.state_of_origin,
        permanent_address: d.profile.permanent_address,
        id_proof_type: d.profile.id_proof_type, id_proof_number: d.profile.id_proof_number,
        emergency_contact_name: d.profile.emergency_contact_name,
        emergency_contact_phone: d.profile.emergency_contact_phone,
        emergency_contact_relation: d.profile.emergency_contact_relation,
        monthly_rent: String(d.profile.monthly_rent),
        security_deposit: String(d.profile.security_deposit),
        rent_due_date: String(d.profile.rent_due_date),
        notes: d.profile.notes ?? "",
      });
    } catch (e) { setError(apiError(e, "Could not load this resident.")); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    const e: Record<string, string> = {};
    if (!form.name?.trim()) e.name = "Name is required";
    if (!/^\S+@\S+\.\S+$/.test(form.email ?? "")) e.email = "Enter a valid email";
    if (!/^[0-9]{10}$/.test((form.phone ?? "").replace(/\s/g, ""))) e.phone = "Phone must be 10 digits";
    if (!(Number(form.monthly_rent) > 0)) e.monthly_rent = "Rent must be greater than 0";
    if (!(Number(form.security_deposit) >= 0)) e.security_deposit = "Deposit cannot be negative";
    const due = Number(form.rent_due_date);
    if (!(due >= 1 && due <= 31)) e.rent_due_date = "Due day must be 1–31";
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true); setError(null);
    try {
      const payload: Record<string, unknown> = {};
      for (const f of FIELDS) payload[f] = form[f]?.trim() || null;
      payload.monthly_rent = Number(form.monthly_rent);
      payload.security_deposit = Number(form.security_deposit);
      payload.rent_due_date = due;
      await api.put(`/residents/${id}`, payload);
      router.push(`/dashboard/residents/${id}`);
    } catch (err) { setError(apiError(err)); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="skeleton h-64 w-full" />;
  if (error && !name) return <ErrorState message={error} onRetry={load} />;

  const field = (key: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, full = false) => (
    <Field key={key} label={label} error={errors[key]} full={full}>
      <input className={`input ${errors[key] ? "input-error" : ""}`} value={form[key] ?? ""}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </Field>
  );

  return (
    <div>
      <Breadcrumbs items={[{ label: "Residents", href: "/dashboard/residents" },
        { label: name, href: `/dashboard/residents/${id}` }, { label: "Edit" }]} />
      <PageHeader eyebrow="Residents" title={`Edit ${name}`}
        subtitle="Room and bed changes are done from Transfer on the resident profile."
        illustration="community" />
      {error && <div className="mb-4 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm" role="alert">{error}</div>}

      <FormSection title="Personal">
        {field("name", "Full name")}
        {field("phone", "Phone (10 digits)", { inputMode: "numeric" })}
        {field("email", "Email", { type: "email" })}
        {field("purpose_of_stay", "Purpose of stay")}
        {field("company_or_college", "Company / college")}
        {field("city_of_origin", "City of origin")}
        {field("state_of_origin", "State of origin")}
        {field("permanent_address", "Permanent address", {}, true)}
      </FormSection>
      <FormSection title="KYC & emergency contact">
        {field("id_proof_type", "ID proof type")}
        {field("id_proof_number", "ID proof number")}
        {field("emergency_contact_name", "Emergency contact name")}
        {field("emergency_contact_phone", "Emergency contact phone", { inputMode: "numeric" })}
        {field("emergency_contact_relation", "Relation")}
      </FormSection>
      <FormSection title="Rent terms">
        {field("monthly_rent", "Monthly rent (₹)", { type: "number", min: 0 })}
        {field("security_deposit", "Security deposit (₹)", { type: "number", min: 0 })}
        {field("rent_due_date", "Rent due day", { type: "number", min: 1, max: 31 })}
        {field("notes", "Notes", {}, true)}
      </FormSection>

      <div className="flex gap-2">
        <Link href={`/dashboard/residents/${id}`}><Button variant="secondary">Cancel</Button></Link>
        <span className="ml-auto"><Button loading={busy} onClick={save}>Save changes</Button></span>
      </div>
    </div>
  );
}
