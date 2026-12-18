"use client";

/** Settings: Property | Billing rules | Meal cut-offs | Roles & permissions
 * | Subscription. Persists via GET/PUT /api/operations/settings (writes the
 * same FinancialSettings table as the financials settings API). Owner edits;
 * staff/resident read-only. Upgrade honestly disabled (no billing keys). */
import React, { useCallback, useEffect, useState } from "react";
import { Check, Lock } from "lucide-react";
import api from "../../../../lib/axios";
import { fmtDate, inr, titleCase } from "../../../../lib/format";
import { useAuthStore } from "../../../../store/authStore";
import { usePGStore } from "../../../../store/pgStore";
import { Badge, Button, Card, ErrorState, PageHeader } from "../../../../components/ui/primitives";
import { Breadcrumbs, Field, FormSection, Tabs } from "../../../../components/ui/industrial";
import { errMsg } from "../../../../components/dashboard/types";

interface Settings {
  property: {
    id: string; name: string; address: string; city: string; pincode: string;
    amenities: string[]; total_floors: number; total_rooms: number; total_beds: number;
    approval_status?: string;
  };
  rules: string | null;
  billing: {
    default_rent_due_day: number; late_fee_percent: number; tax_percent: number;
    owner_upi_id: string | null; owner_upi_name: string | null;
    grace_days: number; electricity_rate: number;
  };
  meal_cutoffs: { breakfast_cutoff: string; lunch_cutoff: string; dinner_cutoff: string };
  subscription: {
    plan: string; start_date: string | null; end_date: string | null;
    days_left: number | null; billing_connected: boolean;
  };
}

const PLANS = [
  { key: "starter", name: "Starter", price: 1499, blurb: "For a single PG getting organised.",
    features: ["1 property", "Residents, rooms & beds", "Rent invoicing & dues", "Meal tokens & menu", "Maintenance tickets"] },
  { key: "professional", name: "Professional", price: 3499, blurb: "For growing PGs that run on Trivon daily.",
    features: ["Multi-PG portfolio", "Everything in Starter", "Staff, payroll & attendance", "Inventory & grocery", "Analytics & reports", "Notices, polls & packages"] },
  { key: "enterprise", name: "Enterprise", price: null, blurb: "Custom pricing for chains and large operators.",
    features: ["Unlimited properties", "Everything in Professional", "Custom onboarding", "Priority support"] },
];

const PERMISSIONS: { area: string; owner: string; staff: string; resident: string }[] = [
  { area: "Dashboard & operations board", owner: "Full", staff: "View + act", resident: "Own home only" },
  { area: "Residents & rooms", owner: "Full", staff: "Manage", resident: "Own profile" },
  { area: "Invoices & collections", owner: "Full", staff: "Record payments", resident: "Own bills only" },
  { area: "Food, menu & meal tokens", owner: "Full", staff: "Manage & claim tokens", resident: "Confirm / skip own meals" },
  { area: "Maintenance tickets", owner: "Full", staff: "Assign & resolve", resident: "Raise & track own" },
  { area: "Notices, polls & packages", owner: "Post & manage", staff: "Post & log", resident: "Read, vote, collect own" },
  { area: "Gate passes & visitors", owner: "Approve", staff: "Approve", resident: "Request own" },
  { area: "Staff & payroll", owner: "Full", staff: "No access", resident: "No access" },
  { area: "Analytics & multi-PG", owner: "Full", staff: "No access", resident: "No access" },
  { area: "Settings & subscription", owner: "Edit", staff: "Read-only", resident: "Read-only (rules)" },
];

export default function SettingsPage() {
  const { user } = useAuthStore();
  const { currentPG } = usePGStore();
  const isOwner = user?.role === "owner";
  const [tab, setTab] = useState("property");
  const [data, setData] = useState<Settings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [property, setProperty] = useState({ name: "", address: "", city: "", pincode: "", amenities: "" });
  const [rules, setRules] = useState("");
  const [billing, setBilling] = useState({
    default_rent_due_day: 5, late_fee_percent: 0, grace_days: 3,
    electricity_rate: 0, owner_upi_id: "", owner_upi_name: "",
  });
  const [cutoffs, setCutoffs] = useState({ breakfast_cutoff: "21:00", lunch_cutoff: "09:00", dinner_cutoff: "15:00" });

  const apply = (s: Settings) => {
    setData(s);
    setProperty({
      name: s.property.name, address: s.property.address, city: s.property.city,
      pincode: s.property.pincode, amenities: (s.property.amenities ?? []).join(", "),
    });
    setRules(s.rules ?? "");
    setBilling({
      default_rent_due_day: s.billing.default_rent_due_day,
      late_fee_percent: s.billing.late_fee_percent,
      grace_days: s.billing.grace_days,
      electricity_rate: s.billing.electricity_rate,
      owner_upi_id: s.billing.owner_upi_id ?? "",
      owner_upi_name: s.billing.owner_upi_name ?? "",
    });
    setCutoffs(s.meal_cutoffs);
  };

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.get("/operations/settings", {
        params: currentPG?.id ? { pg_id: currentPG.id } : {},
      });
      apply(res.data.data);
    } catch (e) {
      setError(errMsg(e, "Could not load settings. Try again."));
    } finally { setLoading(false); }
  }, [currentPG?.id]);

  useEffect(() => { load(); }, [load]);

  const save = async (payload: Record<string, unknown>, message: string) => {
    setBusy(true); setFlash(null);
    try {
      const res = await api.put("/operations/settings", {
        ...payload, ...(currentPG?.id ? { pg_id: currentPG.id } : {}),
      });
      apply(res.data.data);
      setFlash(message);
    } catch (e) {
      setFlash(errMsg(e, "Could not save. Try again."));
    } finally { setBusy(false); }
  };

  if (loading) return <div className="space-y-4" aria-label="Loading settings">
    <div className="skeleton h-16 w-1/2" /><div className="skeleton h-64 w-full" /></div>;
  if (error || !data) return <ErrorState message={error ?? undefined} onRetry={load} />;

  const sub = data.subscription;
  const onTrial = ["free", "trial"].includes((sub.plan || "").toLowerCase());

  return (
    <div>
      <Breadcrumbs items={[{ label: "Home", href: "/dashboard" }, { label: "Settings" }]} />
      <PageHeader title="Settings" illustration="portfolio"
        subtitle={`Configuration for ${data.property.name}.`}
        actions={!isOwner ? <Badge accent="neutral"><Lock size={12} aria-hidden /> Read-only for your role</Badge> : undefined} />

      {flash && (
        <p className="mb-4 rounded-xl border border-green2-100 bg-green2-50 px-4 py-3 text-sm font-medium text-textPrimary" role="status">
          {flash}
        </p>
      )}

      <Tabs active={tab} onChange={setTab} tabs={[
        { key: "property", label: "Property" },
        { key: "billing", label: "Billing rules" },
        { key: "meals", label: "Meal cut-offs" },
        { key: "roles", label: "Roles & permissions" },
        { key: "subscription", label: "Subscription" },
      ]} />

      {tab === "property" && (
        <>
          <FormSection title="Property details"
            description={`${data.property.total_floors} floor(s) · ${data.property.total_rooms} room(s) · ${data.property.total_beds} bed(s) declared. Rooms and beds are managed in the Rooms module.`}>
            <Field label="Property name" required>
              <input className="input" disabled={!isOwner} value={property.name}
                onChange={(e) => setProperty({ ...property, name: e.target.value })} />
            </Field>
            <Field label="City" required>
              <input className="input" disabled={!isOwner} value={property.city}
                onChange={(e) => setProperty({ ...property, city: e.target.value })} />
            </Field>
            <Field label="Address" required full>
              <textarea className="input" rows={2} disabled={!isOwner} value={property.address}
                onChange={(e) => setProperty({ ...property, address: e.target.value })} />
            </Field>
            <Field label="Pincode" required>
              <input className="input" disabled={!isOwner} value={property.pincode}
                onChange={(e) => setProperty({ ...property, pincode: e.target.value })} />
            </Field>
            <Field label="Amenities" hint="Comma separated, e.g. WiFi, Food, Laundry, Power backup">
              <input className="input" disabled={!isOwner} value={property.amenities}
                onChange={(e) => setProperty({ ...property, amenities: e.target.value })} />
            </Field>
          </FormSection>
          <FormSection title="House rules" description="Shown to residents in their app.">
            <Field label="Rules" full>
              <textarea className="input" rows={6} disabled={!isOwner} value={rules}
                placeholder={"Gate closes at 10 PM.\nVisitors only in the common area.\nQuiet hours after 11 PM."}
                onChange={(e) => setRules(e.target.value)} />
            </Field>
          </FormSection>
          {isOwner && (
            <Button loading={busy} onClick={() => save({
              property: {
                name: property.name, address: property.address, city: property.city,
                pincode: property.pincode,
                amenities: property.amenities.split(",").map((a) => a.trim()).filter(Boolean),
              },
              rules,
            }, "Property settings saved.")}>
              Save property settings
            </Button>
          )}
        </>
      )}

      {tab === "billing" && (
        <>
          <FormSection title="Billing rules"
            description="Applied when invoices are generated. Due day and late fee are shared with Financials settings.">
            <Field label="Rent due day of month" hint="1–28">
              <input type="number" min={1} max={28} className="input" disabled={!isOwner}
                value={billing.default_rent_due_day}
                onChange={(e) => setBilling({ ...billing, default_rent_due_day: Number(e.target.value) })} />
            </Field>
            <Field label="Grace period (days)" hint="Days after due date before late fee applies">
              <input type="number" min={0} max={31} className="input" disabled={!isOwner}
                value={billing.grace_days}
                onChange={(e) => setBilling({ ...billing, grace_days: Number(e.target.value) })} />
            </Field>
            <Field label="Late fee (% of invoice)">
              <input type="number" min={0} step="0.1" className="input" disabled={!isOwner}
                value={billing.late_fee_percent}
                onChange={(e) => setBilling({ ...billing, late_fee_percent: Number(e.target.value) })} />
            </Field>
            <Field label="Electricity rate (₹ per unit)">
              <input type="number" min={0} step="0.1" className="input" disabled={!isOwner}
                value={billing.electricity_rate}
                onChange={(e) => setBilling({ ...billing, electricity_rate: Number(e.target.value) })} />
            </Field>
            <Field label="Owner UPI ID" hint="Shown to residents for manual UPI payment">
              <input className="input" disabled={!isOwner} value={billing.owner_upi_id}
                placeholder="yourname@okhdfcbank"
                onChange={(e) => setBilling({ ...billing, owner_upi_id: e.target.value })} />
            </Field>
            <Field label="UPI display name">
              <input className="input" disabled={!isOwner} value={billing.owner_upi_name}
                onChange={(e) => setBilling({ ...billing, owner_upi_name: e.target.value })} />
            </Field>
          </FormSection>
          {isOwner && (
            <Button loading={busy} onClick={() => save({ billing }, "Billing rules saved.")}>
              Save billing rules
            </Button>
          )}
          <p className="mt-3 text-sm text-textSecondary">
            Online collection (Razorpay) is not connected yet — residents pay at office/UPI
            and payments are recorded in Financials.
          </p>
        </>
      )}

      {tab === "meals" && (
        <>
          <FormSection title="Meal RSVP cut-offs"
            description="Residents confirm or skip a meal before its cut-off so the kitchen cooks the right quantity.">
            <Field label="Breakfast cut-off" hint="Previous evening">
              <input type="time" className="input" disabled={!isOwner} value={cutoffs.breakfast_cutoff}
                onChange={(e) => setCutoffs({ ...cutoffs, breakfast_cutoff: e.target.value })} />
            </Field>
            <Field label="Lunch cut-off">
              <input type="time" className="input" disabled={!isOwner} value={cutoffs.lunch_cutoff}
                onChange={(e) => setCutoffs({ ...cutoffs, lunch_cutoff: e.target.value })} />
            </Field>
            <Field label="Dinner cut-off">
              <input type="time" className="input" disabled={!isOwner} value={cutoffs.dinner_cutoff}
                onChange={(e) => setCutoffs({ ...cutoffs, dinner_cutoff: e.target.value })} />
            </Field>
          </FormSection>
          {isOwner && (
            <Button loading={busy} onClick={() => save({ meal_cutoffs: cutoffs }, "Meal cut-offs saved.")}>
              Save meal cut-offs
            </Button>
          )}
        </>
      )}

      {tab === "roles" && (
        <Card className="overflow-hidden">
          <div className="table-wrap !border-0">
            <table className="table">
              <thead><tr><th>Area</th><th>Owner</th><th>Staff</th><th>Resident</th></tr></thead>
              <tbody>
                {PERMISSIONS.map((row) => (
                  <tr key={row.area}>
                    <td className="font-semibold text-textPrimary">{row.area}</td>
                    <td>{row.owner}</td><td>{row.staff}</td><td>{row.resident}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border px-4 py-3 text-xs text-textMuted">
            Read-only reference — enforced server-side on every API. Residents only ever see their own data.
          </p>
        </Card>
      )}

      {tab === "subscription" && (
        <div>
          <Card className="mb-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">Current plan</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-textPrimary">
                  {onTrial ? "Free trial" : titleCase(sub.plan)}
                </p>
                <p className="mt-1 text-sm text-textSecondary">
                  {sub.end_date
                    ? `${onTrial ? "Trial" : "Plan"} ends ${fmtDate(sub.end_date)}${sub.days_left !== null ? ` · ${Math.max(0, sub.days_left)} day(s) left` : ""}`
                    : "No subscription end date recorded for this property yet. New properties start with a 30-day free trial."}
                </p>
              </div>
              <Badge accent={onTrial ? "amber" : "green"} dot>{onTrial ? "Trial" : "Active"}</Badge>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {PLANS.map((plan) => {
              const current = sub.plan?.toLowerCase() === plan.key;
              return (
                <Card key={plan.key} className={`p-5 ${plan.key === "professional" ? "ring-2 ring-primary-100" : ""}`}>
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-lg font-extrabold text-textPrimary">{plan.name}</h3>
                    {plan.key === "professional" && <Badge accent="saffron">Popular</Badge>}
                    {current && <Badge accent="green">Current</Badge>}
                  </div>
                  <p className="mt-2 font-display text-3xl font-extrabold text-textPrimary">
                    {plan.price ? <>{inr(plan.price)}<span className="text-sm font-semibold text-textSecondary">/month</span></> : "Custom"}
                  </p>
                  <p className="mt-1 text-sm text-textSecondary">{plan.blurb} 30-day free trial on paid plans.</p>
                  <ul className="mt-4 space-y-2 text-sm text-textSecondary">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <Check size={15} className="mt-0.5 shrink-0 text-green2-600" aria-hidden />{f}
                      </li>
                    ))}
                  </ul>
                  <Button className="mt-5 w-full" disabled={current || !isOwner}
                    variant={plan.key === "professional" ? "primary" : "secondary"}
                    title="Subscription billing is not connected yet">
                    {current ? "Current plan" : plan.price ? `Upgrade to ${plan.name}` : "Talk to us"}
                  </Button>
                </Card>
              );
            })}
          </div>
          <p className="mt-4 rounded-xl border border-amber2-100 bg-amber2-50 px-4 py-3 text-sm text-textSecondary">
            Subscription billing is not connected yet (Razorpay keys pending) — upgrades are
            disabled and no charge will be made. Your trial and data are unaffected.
          </p>
        </div>
      )}
    </div>
  );
}
