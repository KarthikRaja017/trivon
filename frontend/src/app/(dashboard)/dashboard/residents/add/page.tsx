"use client";

/** Resident onboarding — stepped page: Personal → KYC → Room & bed → Terms → Review. */
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import api from "../../../../../lib/axios";
import { fmtDate, inr, titleCase } from "../../../../../lib/format";
import { Button, PageHeader } from "../../../../../components/ui/primitives";
import { Breadcrumbs, Field, FormSection } from "../../../../../components/ui/industrial";
import { apiError, type RoomRow } from "../../../../../components/residents/types";

const STEPS = ["Personal", "KYC documents", "Room & bed", "Deposit & rent", "Review"];

interface Form {
  name: string; email: string; phone: string; purpose_of_stay: string;
  company_or_college: string; city_of_origin: string; state_of_origin: string;
  permanent_address: string;
  emergency_contact_name: string; emergency_contact_phone: string;
  emergency_contact_relation: string;
  id_proof_type: string; id_proof_number: string;
  doc_file_name: string; doc_file_url: string;
  room_id: string; bed_number: string; check_in_date: string;
  monthly_rent: string; security_deposit: string; rent_due_date: string;
  meal_opted: boolean; notes: string;
}

const initial: Form = {
  name: "", email: "", phone: "", purpose_of_stay: "Work", company_or_college: "",
  city_of_origin: "", state_of_origin: "", permanent_address: "",
  emergency_contact_name: "", emergency_contact_phone: "", emergency_contact_relation: "Parent",
  id_proof_type: "Aadhaar", id_proof_number: "", doc_file_name: "", doc_file_url: "",
  room_id: "", bed_number: "", check_in_date: new Date().toISOString().slice(0, 10),
  monthly_rent: "", security_deposit: "", rent_due_date: "5",
  meal_opted: false, notes: "",
};

export default function AddResidentPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [rooms, setRooms] = useState<RoomRow[]>([]);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    api.get("/residents/rooms/available")
      .then((r) => setRooms(r.data.data ?? []))
      .catch((e) => setRoomsError(apiError(e, "Could not load vacant beds.")));
  }, []);

  const set = (k: keyof Form, v: string | boolean) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };
  const room = useMemo(() => rooms.find((r) => r.id === form.room_id), [rooms, form.room_id]);

  const validate = (s: number): boolean => {
    const e: Record<string, string> = {};
    const req = (k: keyof Form, label: string) => { if (!String(form[k]).trim()) e[k] = `${label} is required`; };
    if (s === 0) {
      req("name", "Full name"); req("email", "Email"); req("phone", "Phone");
      req("city_of_origin", "City"); req("state_of_origin", "State");
      req("permanent_address", "Permanent address");
      req("emergency_contact_name", "Emergency contact name");
      req("emergency_contact_phone", "Emergency contact phone");
      if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) e.email = "Enter a valid email";
      if (form.phone && !/^[0-9]{10}$/.test(form.phone.replace(/\s/g, ""))) e.phone = "Phone must be 10 digits";
      if (form.emergency_contact_phone && !/^[0-9]{10}$/.test(form.emergency_contact_phone.replace(/\s/g, "")))
        e.emergency_contact_phone = "Phone must be 10 digits";
    }
    if (s === 1) { req("id_proof_type", "ID proof type"); req("id_proof_number", "ID proof number"); }
    if (s === 2) {
      req("room_id", "Room"); req("bed_number", "Bed"); req("check_in_date", "Check-in date");
      if (form.bed_number && room && !room.vacant_beds.includes(form.bed_number))
        e.bed_number = "That bed is no longer vacant — pick another";
    }
    if (s === 3) {
      if (!(Number(form.monthly_rent) > 0)) e.monthly_rent = "Rent must be greater than 0";
      if (!(Number(form.security_deposit) >= 0) || form.security_deposit === "")
        e.security_deposit = "Deposit is required (0 allowed)";
      const due = Number(form.rent_due_date);
      if (!(due >= 1 && due <= 31)) e.rent_due_date = "Due day must be 1–31";
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const next = () => { if (validate(step)) setStep((s) => Math.min(s + 1, STEPS.length - 1)); };

  const submit = async () => {
    for (let s = 0; s < 4; s++) if (!validate(s)) { setStep(s); return; }
    setBusy(true); setSubmitError(null);
    try {
      const res = await api.post("/residents", {
        name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(),
        purpose_of_stay: form.purpose_of_stay,
        company_or_college: form.company_or_college.trim() || null,
        city_of_origin: form.city_of_origin.trim(), state_of_origin: form.state_of_origin.trim(),
        permanent_address: form.permanent_address.trim(),
        emergency_contact_name: form.emergency_contact_name.trim(),
        emergency_contact_phone: form.emergency_contact_phone.trim(),
        emergency_contact_relation: form.emergency_contact_relation,
        id_proof_type: form.id_proof_type, id_proof_number: form.id_proof_number.trim(),
        room_id: form.room_id, bed_number: form.bed_number,
        check_in_date: form.check_in_date,
        monthly_rent: Number(form.monthly_rent),
        security_deposit: Number(form.security_deposit),
        rent_due_date: Number(form.rent_due_date),
        meal_opted: form.meal_opted,
        notes: form.notes.trim() || null,
        documents: form.doc_file_name.trim()
          ? [{ document_type: "id_proof", file_name: form.doc_file_name.trim(),
               file_url: form.doc_file_url.trim() || undefined }]
          : [],
      });
      router.push(`/dashboard/residents/${res.data.data.profile.id}`);
    } catch (e) {
      // 409 = bed was taken between selection and submit; send user back to bed step.
      const status = (e as { response?: { status?: number } })?.response?.status;
      setSubmitError(apiError(e));
      if (status === 409) {
        setStep(2);
        api.get("/residents/rooms/available").then((r) => setRooms(r.data.data ?? [])).catch(() => {});
      }
    } finally { setBusy(false); }
  };

  const input = (k: keyof Form, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input className={`input ${errors[k] ? "input-error" : ""}`} value={String(form[k])}
      onChange={(e) => set(k, e.target.value)} {...props} />
  );

  return (
    <div>
      <Breadcrumbs items={[{ label: "Residents", href: "/dashboard/residents" }, { label: "Onboard resident" }]} />
      <PageHeader eyebrow="Residents" title="Onboard resident"
        subtitle="Creates the resident account, allots a vacant bed and records KYC for verification."
        illustration="community" />

      <ol className="mb-6 flex flex-wrap gap-2" aria-label="Onboarding progress">
        {STEPS.map((label, i) => (
          <li key={label}>
            <button type="button" disabled={i > step} onClick={() => i < step && setStep(i)}
              className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${
                i === step ? "border-primary-500 bg-primary-50 text-primary-700"
                : i < step ? "border-green2-100 bg-green2-50 text-green2-600"
                : "border-border bg-white text-textMuted"}`}
              aria-current={i === step ? "step" : undefined}>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-xs font-bold">
                {i < step ? <Check size={12} aria-hidden /> : i + 1}
              </span>
              {label}
            </button>
          </li>
        ))}
      </ol>

      {submitError && (
        <div className="mb-4 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm text-textPrimary" role="alert">
          {submitError}
        </div>
      )}

      {step === 0 && (
        <FormSection title="Personal details">
          <Field label="Full name" required error={errors.name}>{input("name", { placeholder: "Resident name" })}</Field>
          <Field label="Phone (10 digits)" required error={errors.phone}>{input("phone", { inputMode: "numeric", placeholder: "98XXXXXXXX" })}</Field>
          <Field label="Email" required error={errors.email}>{input("email", { type: "email", placeholder: "resident@example.com" })}</Field>
          <Field label="Purpose of stay" required>
            <select className="input" value={form.purpose_of_stay} onChange={(e) => set("purpose_of_stay", e.target.value)}>
              <option>Work</option><option>Study</option><option>Internship</option><option>Other</option>
            </select>
          </Field>
          <Field label="Company / college">{input("company_or_college")}</Field>
          <Field label="City of origin" required error={errors.city_of_origin}>{input("city_of_origin")}</Field>
          <Field label="State of origin" required error={errors.state_of_origin}>{input("state_of_origin")}</Field>
          <Field label="Permanent address" required error={errors.permanent_address} full>{input("permanent_address")}</Field>
          <Field label="Emergency contact name" required error={errors.emergency_contact_name}>{input("emergency_contact_name")}</Field>
          <Field label="Emergency contact phone" required error={errors.emergency_contact_phone}>{input("emergency_contact_phone", { inputMode: "numeric" })}</Field>
          <Field label="Relation" required>
            <select className="input" value={form.emergency_contact_relation}
              onChange={(e) => set("emergency_contact_relation", e.target.value)}>
              <option>Parent</option><option>Sibling</option><option>Spouse</option>
              <option>Friend</option><option>Guardian</option><option>Other</option>
            </select>
          </Field>
        </FormSection>
      )}

      {step === 1 && (
        <FormSection title="KYC documents"
          description="Record the ID proof now; owner/staff verify it from the resident's Documents tab. External Aadhaar verification is not connected — the file name / URL is stored as a record for manual review.">
          <Field label="ID proof type" required error={errors.id_proof_type}>
            <select className="input" value={form.id_proof_type} onChange={(e) => set("id_proof_type", e.target.value)}>
              <option>Aadhaar</option><option>PAN</option><option>Passport</option>
              <option>Driving licence</option><option>Voter ID</option>
            </select>
          </Field>
          <Field label="ID proof number" required error={errors.id_proof_number}>{input("id_proof_number")}</Field>
          <Field label="Document file name" hint="e.g. aadhaar-front.pdf — optional, can be added later">
            {input("doc_file_name", { placeholder: "aadhaar-front.pdf" })}
          </Field>
          <Field label="Document URL (optional)">{input("doc_file_url", { placeholder: "https://…" })}</Field>
        </FormSection>
      )}

      {step === 2 && (
        <FormSection title="Room & bed allotment"
          description="Only vacant beds are selectable. Allotment is re-checked on the server — a bed taken in the meantime is rejected.">
          {roomsError && <p className="text-sm text-error sm:col-span-2" role="alert">{roomsError}</p>}
          {!roomsError && rooms.length === 0 && (
            <p className="text-sm text-textSecondary sm:col-span-2">
              No vacant beds right now. <Link className="font-semibold text-primary-700 hover:underline" href="/dashboard/rooms/new">Add a room</Link> first.
            </p>
          )}
          <Field label="Room" required error={errors.room_id}>
            <select className="input" value={form.room_id}
              onChange={(e) => {
                const r = rooms.find((x) => x.id === e.target.value);
                setForm((f) => ({ ...f, room_id: e.target.value, bed_number: "",
                  monthly_rent: r ? String(r.monthly_rent) : f.monthly_rent }));
                setErrors((er) => ({ ...er, room_id: "" }));
              }}>
              <option value="">Select room…</option>
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Room {r.room_number} · floor {r.floor} · {titleCase(r.room_type)} · {r.vacant_beds.length} vacant · {inr(r.monthly_rent)}/mo
                </option>))}
            </select>
          </Field>
          <Field label="Vacant bed" required error={errors.bed_number}>
            <select className="input" value={form.bed_number} disabled={!room}
              onChange={(e) => set("bed_number", e.target.value)}>
              <option value="">Select bed…</option>
              {(room?.vacant_beds ?? []).map((b) => <option key={b} value={b}>Bed {b}</option>)}
            </select>
          </Field>
          <Field label="Check-in date" required error={errors.check_in_date}>
            {input("check_in_date", { type: "date" })}
          </Field>
        </FormSection>
      )}

      {step === 3 && (
        <FormSection title="Deposit & rent terms">
          <Field label="Monthly rent (₹)" required error={errors.monthly_rent}
            hint={room ? `Room rate is ${inr(room.monthly_rent)} — adjust if agreed differently` : undefined}>
            {input("monthly_rent", { type: "number", min: 0 })}
          </Field>
          <Field label="Security deposit (₹)" required error={errors.security_deposit}>
            {input("security_deposit", { type: "number", min: 0 })}
          </Field>
          <Field label="Rent due day of month" required error={errors.rent_due_date}>
            {input("rent_due_date", { type: "number", min: 1, max: 31 })}
          </Field>
          <Field label="Meals opted">
            <label className="flex items-center gap-2 pt-2 text-sm font-medium text-textPrimary">
              <input type="checkbox" checked={form.meal_opted}
                onChange={(e) => set("meal_opted", e.target.checked)} />
              Resident opts into the meal plan
            </label>
          </Field>
          <Field label="Notes" full>{input("notes", { placeholder: "Anything the team should know" })}</Field>
        </FormSection>
      )}

      {step === 4 && (
        <FormSection title="Review & create"
          description="Creates the resident login + profile, marks the bed occupied and logs the onboarding in the audit trail.">
          {[
            ["Resident", `${form.name} · ${form.phone} · ${form.email}`],
            ["Stay", `${form.purpose_of_stay}${form.company_or_college ? ` at ${form.company_or_college}` : ""}, from ${form.city_of_origin}, ${form.state_of_origin}`],
            ["Emergency contact", `${form.emergency_contact_name} (${form.emergency_contact_relation}) · ${form.emergency_contact_phone}`],
            ["KYC", `${form.id_proof_type} ${form.id_proof_number}${form.doc_file_name ? ` · ${form.doc_file_name} (pending verification)` : " · no document recorded yet"}`],
            ["Room & bed", room ? `Room ${room.room_number} (floor ${room.floor}) · Bed ${form.bed_number} · check-in ${fmtDate(form.check_in_date)}` : "—"],
            ["Terms", `${inr(Number(form.monthly_rent))}/month · deposit ${inr(Number(form.security_deposit))} · rent due day ${form.rent_due_date}${form.meal_opted ? " · meals opted" : ""}`],
          ].map(([label, value]) => (
            <div key={label} className="sm:col-span-2 flex flex-wrap gap-2 border-b border-border pb-3 last:border-0">
              <span className="w-40 shrink-0 text-[11px] font-bold uppercase tracking-wider text-textMuted">{label}</span>
              <span className="text-sm font-medium text-textPrimary">{value}</span>
            </div>
          ))}
        </FormSection>
      )}

      <div className="flex flex-wrap gap-2">
        {step > 0 && <Button variant="secondary" onClick={() => setStep(step - 1)}>Back</Button>}
        <Link href="/dashboard/residents"><Button variant="ghost">Cancel</Button></Link>
        <span className="ml-auto">
          {step < STEPS.length - 1
            ? <Button onClick={next}>Continue</Button>
            : <Button loading={busy} onClick={submit}>Create resident & allot bed</Button>}
        </span>
      </div>
    </div>
  );
}
