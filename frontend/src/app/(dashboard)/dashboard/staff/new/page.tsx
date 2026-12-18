"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import api from "../../../../../lib/axios";
import { PageHeader, Button } from "../../../../../components/ui/primitives";
import { Breadcrumbs, FormSection, Field } from "../../../../../components/ui/industrial";
import { errMsg } from "../../../../../components/staff/types";

const ROLES = ["Manager", "Cook", "Assistant Cook", "Guard", "Housekeeper", "Cleaner", "Receptionist", "Maintenance", "Other"];

export default function NewStaffPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [roleTitle, setRoleTitle] = useState("Cook");
  const [salary, setSalary] = useState(0);
  const [joiningDate, setJoiningDate] = useState(new Date().toISOString().slice(0, 10));
  const [pan, setPan] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifsc, setIfsc] = useState("");
  const [idProofType, setIdProofType] = useState("Aadhaar");
  const [idProofNumber, setIdProofNumber] = useState("");
  const [createAccount, setCreateAccount] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = "Staff name is required.";
    if (!/^[6-9]\d{9}$/.test(phone.trim())) errs.phone = "Enter a valid 10-digit mobile number.";
    if (email && !/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = "Enter a valid email address.";
    if (salary <= 0) errs.salary = "Monthly salary must be more than ₹0.";
    if (!joiningDate) errs.joiningDate = "Joining date is required.";
    if (createAccount && !email.trim()) errs.email = "Email is required to create a login account.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    setSubmitError(null);
    try {
      const res = await api.post("/staff", {
        name: name.trim(), phone: phone.trim(), email: email.trim() || null,
        role_title: roleTitle, salary, joining_date: joiningDate,
        pan_number: pan.trim() || null, bank_name: bankName.trim() || null,
        account_number: accountNumber.trim() || null, ifsc_code: ifsc.trim() || null,
        id_proof_type: idProofType, id_proof_number: idProofNumber.trim() || null,
        create_user_account: createAccount,
      });
      router.push(`/dashboard/staff/${res.data.data.id}`);
    } catch (e) {
      setSubmitError(errMsg(e, "Could not add the staff member. Please retry."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Breadcrumbs items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Staff", href: "/dashboard/staff" },
        { label: "Add staff" },
      ]} />
      <PageHeader
        eyebrow="Staff"
        title="Add staff member"
        subtitle="They will appear in attendance, tasks, leave and payroll from today."
        illustration="staff"
      />

      <FormSection title="Profile">
        <Field label="Full name" required error={errors.name}>
          <input className={`input ${errors.name ? "input-error" : ""}`} value={name}
            onChange={(e) => setName(e.target.value)} placeholder="e.g. Ravi Kumar" />
        </Field>
        <Field label="Role" required>
          <select className="input" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)}>
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </Field>
        <Field label="Phone" required error={errors.phone}>
          <input className={`input ${errors.phone ? "input-error" : ""}`} value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="10-digit mobile" inputMode="numeric" />
        </Field>
        <Field label="Email" error={errors.email}>
          <input className={`input ${errors.email ? "input-error" : ""}`} value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
        </Field>
        <Field label="Monthly salary (₹)" required error={errors.salary}
          hint="Payroll deducts absent days from this amount.">
          <input className={`input ${errors.salary ? "input-error" : ""}`} type="number" min={0}
            value={salary} onChange={(e) => setSalary(Number(e.target.value) || 0)} />
        </Field>
        <Field label="Joining date" required error={errors.joiningDate}>
          <input className="input" type="date" value={joiningDate}
            onChange={(e) => setJoiningDate(e.target.value)} />
        </Field>
        <label className="flex items-start gap-2.5 text-sm text-textPrimary sm:col-span-2">
          <input type="checkbox" className="mt-0.5" checked={createAccount}
            onChange={(e) => setCreateAccount(e.target.checked)} />
          <span>
            Create a Trivon login for this staff member
            <span className="block text-[13px] text-textSecondary">
              Uses the email above; the temporary password is Welcome@ plus the last 4 digits of
              their phone. Ask them to change it after first login.
            </span>
          </span>
        </label>
      </FormSection>

      <FormSection title="Identity" description="Kept on the staff profile; document scans can be uploaded from their detail page.">
        <Field label="ID proof type">
          <select className="input" value={idProofType} onChange={(e) => setIdProofType(e.target.value)}>
            {["Aadhaar", "PAN", "Voter ID", "Driving Licence", "Passport"].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="ID proof number">
          <input className="input" value={idProofNumber}
            onChange={(e) => setIdProofNumber(e.target.value)} />
        </Field>
        <Field label="PAN number">
          <input className="input" value={pan} onChange={(e) => setPan(e.target.value.toUpperCase())}
            placeholder="ABCDE1234F" />
        </Field>
      </FormSection>

      <FormSection title="Bank details" description="For salary transfer. Visible to the owner only.">
        <Field label="Bank name">
          <input className="input" value={bankName} onChange={(e) => setBankName(e.target.value)} />
        </Field>
        <Field label="Account number">
          <input className="input" value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value.replace(/\s/g, ""))} inputMode="numeric" />
        </Field>
        <Field label="IFSC code">
          <input className="input" value={ifsc}
            onChange={(e) => setIfsc(e.target.value.toUpperCase())} placeholder="SBIN0001234" />
        </Field>
      </FormSection>

      {submitError && (
        <p className="mb-4 rounded-xl bg-rose2-50 px-4 py-2.5 text-sm font-medium text-rose2-600" role="alert">
          {submitError}
        </p>
      )}
      <div className="flex gap-2">
        <Button loading={busy} onClick={submit}>Add staff member</Button>
        <Button variant="secondary" onClick={() => router.push("/dashboard/staff")}>Cancel</Button>
      </div>
    </div>
  );
}
