"use client";

/** New maintenance ticket — full page form (no modal). */
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import api from "../../../../../lib/axios";
import { titleCase } from "../../../../../lib/format";
import { useAuthStore } from "../../../../../store/authStore";
import { Button, PageHeader } from "../../../../../components/ui/primitives";
import { Breadcrumbs, Field, FormSection } from "../../../../../components/ui/industrial";
import { CATEGORIES, PRIORITIES, errMsg } from "../../../../../components/maintenance/ticketUi";

interface ResidentOption { id: string; name: string; room_number?: string | null }

export default function NewTicketPage() {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isStaff = user?.role === "owner" || user?.role === "staff";
  const [form, setForm] = useState({
    title: "", description: "", category: "plumbing", priority: "medium",
    resident_id: "", photo_url: "",
  });
  const [residents, setResidents] = useState<ResidentOption[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isStaff) return;
    (async () => {
      // Resident picker for filing on behalf; tolerant of list shapes.
      const res = await api.get("/residents", { params: { per_page: 200 } }).catch(() => null);
      const data = res?.data?.data;
      const list = Array.isArray(data) ? data : data?.residents ?? data?.items ?? [];
      setResidents(list.map((r: Record<string, unknown>) => ({
        id: String(r.user_id ?? r.id ?? ""),
        name: String(r.name ?? r.resident_name ?? "Resident"),
        room_number: (r.room_number as string) ?? null,
      })).filter((r: ResidentOption) => r.id));
    })();
  }, [isStaff]);

  const submit = async () => {
    if (!form.title.trim() || !form.description.trim()) {
      setError("Title and description are required."); return;
    }
    setBusy(true); setError(null);
    try {
      const res = await api.post("/maintenance/requests", {
        title: form.title.trim(), description: form.description.trim(),
        category: form.category, priority: form.priority,
        ...(isStaff && form.resident_id ? { resident_id: form.resident_id } : {}),
        images: form.photo_url.trim() ? [form.photo_url.trim()] : [],
      });
      const id = res.data?.data?.id;
      router.push(id ? `/dashboard/maintenance/${id}` : "/dashboard/maintenance");
    } catch (e) {
      setError(errMsg(e, "Could not create the ticket."));
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <Breadcrumbs items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Maintenance", href: "/dashboard/maintenance" },
        { label: "New ticket" },
      ]} />
      <PageHeader
        eyebrow="Ticket system"
        title="New maintenance ticket"
        subtitle="SLA starts at creation: urgent 4h · high 24h · medium 72h · low 168h."
        illustration="maintenance"
        actions={
          <Button variant="secondary" onClick={() => router.push("/dashboard/maintenance")}>
            <ArrowLeft size={15} aria-hidden /> Back to queue
          </Button>
        }
      />
      {error && (
        <p role="alert" className="mb-4 rounded-xl bg-rose2-50 px-4 py-3 text-sm font-medium text-rose2-600">{error}</p>
      )}
      <FormSection title="Issue details">
        <Field label="Title" required full>
          <input className="input" value={form.title} placeholder="e.g. Bathroom tap leaking"
            onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Description" required full>
          <textarea className="input" rows={4} value={form.description}
            placeholder="What is wrong, where exactly, and since when?"
            onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>
        <Field label="Category" required>
          <select className="input" value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{titleCase(c)}</option>)}
          </select>
        </Field>
        <Field label="Priority" required hint="Urgent = safety/water/power outage affecting stay.">
          <select className="input" value={form.priority}
            onChange={(e) => setForm({ ...form, priority: e.target.value })}>
            {PRIORITIES.map((p) => <option key={p} value={p}>{titleCase(p)}</option>)}
          </select>
        </Field>
        {isStaff && residents.length > 0 && (
          <Field label="On behalf of resident" hint="Leave blank to file under your own name.">
            <select className="input" value={form.resident_id}
              onChange={(e) => setForm({ ...form, resident_id: e.target.value })}>
              <option value="">Myself / common area</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}{r.room_number ? ` · Room ${r.room_number}` : ""}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Photo evidence URL" hint="Optional image link showing the issue.">
          <input className="input" value={form.photo_url} placeholder="https://…"
            onChange={(e) => setForm({ ...form, photo_url: e.target.value })} />
        </Field>
      </FormSection>
      <div className="flex gap-2">
        <Button loading={busy} onClick={() => void submit()}>Create ticket</Button>
        <Button variant="secondary" onClick={() => router.push("/dashboard/maintenance")}>Cancel</Button>
      </div>
    </div>
  );
}
