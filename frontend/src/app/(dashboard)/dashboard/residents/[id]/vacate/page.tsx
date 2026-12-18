"use client";

/** Vacate workflow — room audit checklist, dues, deposit settlement. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import api from "../../../../../../lib/axios";
import { fmtDate, inr } from "../../../../../../lib/format";
import { Button, Card, ErrorState, PageHeader } from "../../../../../../components/ui/primitives";
import { Breadcrumbs, ConfirmBar, Field, FormSection } from "../../../../../../components/ui/industrial";
import { apiError } from "../../../../../../components/residents/types";

interface Preview {
  resident_id: string; name: string; room_number: string; bed_number: string;
  status: string; security_deposit: number; monthly_rent: number;
  invoice_balance: number; uninvoiced_charges: number; total_dues: number;
  unpaid_invoices: { invoice_id: string; invoice_number: string; status: string;
    total_amount: number; paid_amount: number; balance: number; due_date: string | null }[];
  notice: { expected_vacate_date: string; days_remaining: number } | null;
}
interface ChecklistItem { item: string; condition: string; damage_charge: string }

const DEFAULT_ITEMS = ["Bed frame", "Mattress", "Wardrobe", "Study table & chair", "Fan / AC", "Bathroom fittings", "Room keys"];

export default function VacatePage() {
  const { id } = useParams() as { id: string };
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checklist, setChecklist] = useState<ChecklistItem[]>(
    DEFAULT_ITEMS.map((item) => ({ item, condition: "ok", damage_charge: "0" })));
  const [dues, setDues] = useState("");
  const [vacateDate, setVacateDate] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get(`/residents/${id}/vacate-preview`);
      setPreview(res.data.data);
      setDues(String(Math.round(res.data.data.total_dues)));
    } catch (e) { setError(apiError(e, "Could not load settlement details.")); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  const damageTotal = useMemo(
    () => checklist.reduce((sum, c) => sum + (Number(c.damage_charge) || 0), 0), [checklist]);
  const duesNum = Number(dues) || 0;
  const refund = (preview?.security_deposit ?? 0) - duesNum - damageTotal;

  const confirmVacate = async () => {
    setBusy(true); setSubmitError(null);
    try {
      await api.post(`/residents/${id}/vacate`, {
        checklist: checklist
          .filter((c) => c.item.trim())
          .map((c) => ({ item: c.item.trim(), condition: c.condition,
                         damage_charge: Number(c.damage_charge) || 0 })),
        dues_amount: duesNum,
        vacate_date: vacateDate,
        notes: notes.trim() || undefined,
      });
      router.push(`/dashboard/residents/${id}`);
    } catch (e) { setSubmitError(apiError(e)); setConfirming(false); }
    finally { setBusy(false); }
  };

  if (loading) return <div className="space-y-3">{[1, 2].map((i) => <div key={i} className="skeleton h-28 w-full" />)}</div>;
  if (error || !preview) return <ErrorState message={error ?? "Resident not found."} onRetry={load} />;
  if (preview.status === "checked_out") {
    return (
      <div>
        <Breadcrumbs items={[{ label: "Residents", href: "/dashboard/residents" },
          { label: preview.name, href: `/dashboard/residents/${id}` }, { label: "Vacate" }]} />
        <Card className="px-5 py-8 text-center text-sm text-textSecondary">
          {preview.name} has already vacated. See the settlement on their profile.
        </Card>
      </div>
    );
  }

  return (
    <div>
      <Breadcrumbs items={[{ label: "Residents", href: "/dashboard/residents" },
        { label: preview.name, href: `/dashboard/residents/${id}` }, { label: "Vacate" }]} />
      <PageHeader eyebrow="Vacate" title={`Vacate ${preview.name}`}
        subtitle={`Room ${preview.room_number} · Bed ${preview.bed_number}${preview.notice
          ? ` · notice ends ${fmtDate(preview.notice.expected_vacate_date)} (${preview.notice.days_remaining} days)` : ""}`}
        illustration="rooms" />

      {submitError && (
        <div className="mb-4 rounded-xl border border-rose2-100 bg-rose2-50 px-4 py-3 text-sm" role="alert">{submitError}</div>
      )}
      {confirming && (
        <ConfirmBar
          message={`Vacate ${preview.name} and free bed ${preview.bed_number}? Refund payable ${inr(Math.max(refund, 0))}${refund < 0 ? `, balance owed ${inr(-refund)}` : ""}. This records the settlement and cannot be undone from here.`}
          confirmLabel="Confirm vacate" busy={busy}
          onConfirm={confirmVacate} onCancel={() => setConfirming(false)} />
      )}

      <FormSection title="Room audit checklist"
        description="Walk the room with the resident. Add a damage charge only where something is actually damaged.">
        <div className="sm:col-span-2 space-y-2">
          <div className="grid grid-cols-[1fr_150px_140px_36px] gap-2 text-[11px] font-bold uppercase tracking-wider text-textMuted">
            <span>Item</span><span>Condition</span><span>Damage charge (₹)</span><span />
          </div>
          {checklist.map((c, i) => (
            <div key={i} className="grid grid-cols-[1fr_150px_140px_36px] items-center gap-2">
              <input className="input" value={c.item} aria-label="Checklist item"
                onChange={(e) => setChecklist(checklist.map((x, j) => j === i ? { ...x, item: e.target.value } : x))} />
              <select className="input" value={c.condition} aria-label="Condition"
                onChange={(e) => setChecklist(checklist.map((x, j) => j === i ? { ...x, condition: e.target.value } : x))}>
                <option value="ok">OK</option>
                <option value="worn">Worn (fair use)</option>
                <option value="damaged">Damaged</option>
                <option value="missing">Missing</option>
              </select>
              <input className="input" type="number" min={0} value={c.damage_charge} aria-label="Damage charge"
                onChange={(e) => setChecklist(checklist.map((x, j) => j === i ? { ...x, damage_charge: e.target.value } : x))} />
              <button type="button" aria-label={`Remove ${c.item}`}
                className="btn-ghost btn-sm justify-center"
                onClick={() => setChecklist(checklist.filter((_, j) => j !== i))}>
                <Trash2 size={15} aria-hidden />
              </button>
            </div>
          ))}
          <Button size="sm" variant="secondary"
            onClick={() => setChecklist([...checklist, { item: "", condition: "ok", damage_charge: "0" }])}>
            <Plus size={14} aria-hidden /> Add item</Button>
        </div>
      </FormSection>

      <FormSection title="Outstanding dues"
        description="Pulled from unpaid invoices and uninvoiced charges. Adjust only if something was settled outside the system.">
        <div className="sm:col-span-2">
          {preview.unpaid_invoices.length === 0
            ? <p className="text-sm text-textSecondary">No unpaid invoices.</p>
            : (
              <ul className="space-y-1.5 text-sm">
                {preview.unpaid_invoices.map((inv) => (
                  <li key={inv.invoice_id} className="flex flex-wrap justify-between gap-2">
                    <Link className="font-semibold text-primary-700 hover:underline"
                      href={`/dashboard/financials?invoice=${inv.invoice_id}`}>{inv.invoice_number}</Link>
                    <span className="text-textSecondary">
                      {inr(inv.total_amount)} − paid {inr(inv.paid_amount)} = <strong className="text-textPrimary">{inr(inv.balance)}</strong>
                      {inv.due_date ? ` · due ${fmtDate(inv.due_date)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          {preview.uninvoiced_charges > 0 && (
            <p className="mt-2 text-sm text-textSecondary">
              Uninvoiced charges: <strong className="text-textPrimary">{inr(preview.uninvoiced_charges)}</strong>
            </p>
          )}
        </div>
        <Field label="Dues to deduct (₹)" required>
          <input className="input" type="number" min={0} value={dues}
            onChange={(e) => setDues(e.target.value)} />
        </Field>
        <Field label="Vacate date" required>
          <input className="input" type="date" value={vacateDate}
            onChange={(e) => setVacateDate(e.target.value)} />
        </Field>
        <Field label="Settlement notes" full>
          <input className="input" placeholder="e.g. Keys returned, refund via UPI"
            value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </FormSection>

      <Card className="mb-5 px-5 py-5">
        <h2 className="mb-3 font-display text-base font-bold text-textPrimary">Deposit settlement</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>Security deposit</dt><dd className="font-semibold">{inr(preview.security_deposit)}</dd></div>
          <div className="flex justify-between"><dt>Less: outstanding dues</dt><dd className="font-semibold">− {inr(duesNum)}</dd></div>
          <div className="flex justify-between"><dt>Less: damage charges</dt><dd className="font-semibold">− {inr(damageTotal)}</dd></div>
          <div className="flex justify-between border-t border-border pt-2 text-base">
            <dt className="font-bold">{refund >= 0 ? "Refund payable to resident" : "Balance owed by resident"}</dt>
            <dd className={`font-display font-extrabold ${refund >= 0 ? "text-green2-600" : "text-error"}`}>
              {inr(Math.abs(refund))}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-textSecondary">
          Confirming frees the bed, marks the resident vacated, records this settlement
          against the deposit ledger and writes an audit entry.
        </p>
      </Card>

      <div className="flex gap-2">
        <Link href={`/dashboard/residents/${id}`}><Button variant="secondary">Back</Button></Link>
        <span className="ml-auto">
          <Button variant="danger" loading={busy} onClick={() => setConfirming(true)}>
            Confirm vacate & settlement
          </Button>
        </span>
      </div>
    </div>
  );
}
