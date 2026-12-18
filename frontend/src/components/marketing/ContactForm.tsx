"use client";

import React, { useState } from "react";
import { Mail, Send } from "lucide-react";

/**
 * Honest contact form: there is no public backend endpoint for enquiries,
 * so submitting composes an email in the visitor's own mail app addressed
 * to the team. Nothing is faked as "sent" — the page says exactly that.
 */
const TEAM_EMAIL = "contact@orynez.com";

const INTERESTS = [
  "Book a demo",
  "Pricing question",
  "Multi-PG / Enterprise",
  "Something else",
] as const;

export default function ContactForm() {
  const [form, setForm] = useState({
    name: "", pgName: "", city: "", beds: "", contact: "",
    interest: INTERESTS[0] as string, message: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [opened, setOpened] = useState(false);

  const set = (key: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setForm((f) => ({ ...f, [key]: e.target.value }));
      setErrors((err) => ({ ...err, [key]: "" }));
      setOpened(false);
    };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Please enter your name.";
    if (!form.contact.trim()) next.contact = "Add an email or phone number so we can reply.";
    if (!form.message.trim() && form.interest === "Something else")
      next.message = "Tell us a little about your question.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const subject = `Trivon Stay — ${form.interest}${form.pgName.trim() ? ` (${form.pgName.trim()})` : ""}`;
    const lines = [
      `Name: ${form.name.trim()}`,
      form.pgName.trim() && `PG / property: ${form.pgName.trim()}`,
      form.city.trim() && `City: ${form.city.trim()}`,
      form.beds.trim() && `Approximate beds: ${form.beds.trim()}`,
      `Reply to: ${form.contact.trim()}`,
      `Interested in: ${form.interest}`,
      "",
      form.message.trim() || "Please get in touch with more details.",
    ].filter(Boolean);

    window.location.href = `mailto:${TEAM_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
    setOpened(true);
  };

  const field = (
    key: keyof typeof form,
    label: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {},
  ) => (
    <div>
      <label htmlFor={`contact-${key}`} className="label">{label}</label>
      <input
        id={`contact-${key}`}
        className={`input ${errors[key] ? "input-error" : ""}`}
        value={form[key]}
        onChange={set(key)}
        aria-invalid={Boolean(errors[key])}
        {...props}
      />
      {errors[key] && <span className="field-error">{errors[key]}</span>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="card p-6 sm:p-8">
      <h2 className="font-display text-2xl font-bold tracking-tight">Request a demo or ask a question</h2>
      <p className="mt-2 text-sm leading-relaxed text-textSecondary">
        Fill this in and we will open an email in your mail app addressed to{" "}
        <a href={`mailto:${TEAM_EMAIL}`} className="font-bold text-primary-700 hover:underline">{TEAM_EMAIL}</a>{" "}
        with your details ready — just press send there. Nothing is submitted from this page itself.
      </p>

      <div className="mt-7 grid gap-5 sm:grid-cols-2">
        {field("name", "Your name *", { autoComplete: "name", placeholder: "e.g. Priya Sharma" })}
        {field("contact", "Email or phone *", { autoComplete: "email", placeholder: "Where should we reply?" })}
        {field("pgName", "PG / property name", { placeholder: "e.g. Sunrise Residency" })}
        <div className="grid grid-cols-2 gap-4">
          {field("city", "City", { autoComplete: "address-level2", placeholder: "Chennai" })}
          {field("beds", "Approx. beds", { inputMode: "numeric", placeholder: "60" })}
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="contact-interest" className="label">I am interested in</label>
        <select id="contact-interest" className="input" value={form.interest} onChange={set("interest")}>
          {INTERESTS.map((i) => <option key={i} value={i}>{i}</option>)}
        </select>
      </div>

      <div className="mt-5">
        <label htmlFor="contact-message" className="label">Message</label>
        <textarea
          id="contact-message"
          rows={4}
          className={`input resize-y ${errors.message ? "input-error" : ""}`}
          value={form.message}
          onChange={set("message")}
          placeholder="Tell us about your PG — how many properties, what you use today, and what you want to fix first."
          aria-invalid={Boolean(errors.message)}
        />
        {errors.message && <span className="field-error">{errors.message}</span>}
      </div>

      <button type="submit" className="btn-primary btn-lg mt-7 w-full sm:w-auto">
        <Send size={17} aria-hidden /> Open email to the Trivon team
      </button>

      {opened && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-2xl bg-accent-50 px-4 py-3 text-sm font-medium text-accent-600 animate-fadeIn">
          <Mail size={16} aria-hidden className="mt-0.5 shrink-0" />
          Your mail app should now be open with the message addressed to {TEAM_EMAIL} — press send
          there to reach us. If nothing opened, write to us directly at that address.
        </p>
      )}
    </form>
  );
}
