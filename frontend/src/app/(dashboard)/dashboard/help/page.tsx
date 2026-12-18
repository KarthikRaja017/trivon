"use client";

import React, { useState } from "react";
import { 
  HelpCircle, 
  Search, 
  MessageSquare, 
  Phone, 
  Mail, 
  Clock, 
  ChevronDown, 
  Send, 
  CheckCircle,
  FileText,
  AlertTriangle,
  LifeBuoy,
  Building
} from "lucide-react";
import { useAuthStore } from "../../../../store/authStore";
import { usePGStore } from "../../../../store/pgStore";

export default function HelpSupportPage() {
  const { user } = useAuthStore();
  const { currentPG } = usePGStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [ticketCategory, setTicketCategory] = useState("billing");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [ticketError, setTicketError] = useState<string | null>(null);

  // FAQ state
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const faqs = [
    {
      question: "When is my monthly rent bill generated and due?",
      answer: "Rent invoices are generated automatically on the 1st of every month. The due date is the 5th of the month. You can view and pay your invoices directly from the Financials dashboard in your resident portal."
    },
    {
      question: "How do I claim my daily food/meal plate?",
      answer: "In the Food section of your dashboard, you will find your active Dining RSVP PINs. Simply show your daily breakfast, lunch, or dinner PIN to the dining hall manager at the counter to claim and verify your meal."
    },
    {
      question: "What should I do if something in my room is broken?",
      answer: "Navigate to the Maintenance section in your dashboard and click 'File Room Complaint'. Select your room number, describe the issue, set the priority, and submit. The property staff will be dispatched to resolve it."
    },
    {
      question: "What are the visitor timings and policies?",
      answer: "Visitors and guests are allowed in the common lounge, lobby, and recreation areas between 10:00 AM and 8:00 PM. Overnight stays for guests require prior written approval from the PG Property Manager."
    },
    {
      question: "How do I request a check-out or initiate my notice period?",
      answer: "Per the co-living agreement, residents must provide a minimum of 30 days notice before checking out. You can raise a support ticket or directly email support@trivon.com to formally initiate your notice period."
    },
    {
      question: "Is high-speed Wi-Fi included in my monthly rent?",
      answer: "Yes, unlimited high-speed commercial Wi-Fi is included. The Wi-Fi details and passwords can be found in the Operations/Inventory section or requested at the front reception desk."
    }
  ];

  const filteredFaqs = faqs.filter(
    (faq) => 
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject || !ticketMessage) return;

    // No support-ticket endpoint is wired yet; do not fake a submission.
    setSubmitting(false);
    setSuccess(false);
    setTicketError(
      "Support tickets are not live yet, so this message was not sent. Please contact your PG manager directly, or raise a maintenance request for room issues."
    );
  };

  // No verified support contacts are configured yet; do not invent people,
  // phone numbers or emails here. Owners can add real contacts in Settings.
  const supportContacts: { name: string; role: string; phone: string; email: string; hours: string }[] = [];

  return (
    <div className="space-y-8 animate-fadeIn font-sans text-xs select-none p-4 md:p-6 pb-12">
      {/* Header Banner */}
      <div className="flex justify-between items-start">
        <div className="space-y-1">
          <span className="text-[10px] font-extrabold text-accent uppercase tracking-widest leading-none">
            Helpdesk
          </span>
          <h1 className="font-extrabold text-2xl text-textPrimary uppercase tracking-tight">
            Help & Support Center
          </h1>
          <p className="text-textSecondary font-semibold">
            Find answers to common questions, raise a formal support ticket, or contact property management.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* LEFT COLUMN: FAQs & Search (7 Cols) */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* FAQ Search widget */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-sm space-y-4">
            <h3 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider flex items-center gap-2">
              <HelpCircle size={16} className="text-primary stroke-[2.5]" />
              Frequently Asked Questions
            </h3>
            <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
              Quick answers to help you navigate co-living rules
            </p>
            
            <div className="relative w-full pt-2">
              <span className="absolute inset-y-0 left-0 flex items-center pl-4 pt-2 pointer-events-none text-textMuted">
                <Search size={15} />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search FAQs (e.g. rent, food, Wi-Fi)..."
                className="w-full bg-[#F8F9FC] border border-border rounded-xl py-3 pl-11 pr-4 text-xs font-semibold text-textPrimary placeholder:text-textMuted outline-none focus:bg-white focus:border-primary transition-all"
              />
            </div>

            {/* Accordion List */}
            <div className="space-y-3 pt-3 divide-y divide-border/40">
              {filteredFaqs.length === 0 ? (
                <div className="text-center py-6 text-textMuted font-semibold">
                  No matches found for your query. Try searching another keyword.
                </div>
              ) : (
                filteredFaqs.map((faq, index) => {
                  const isOpen = openFaq === index;
                  return (
                    <div key={index} className="pt-3 first:pt-0">
                      <button
                        onClick={() => setOpenFaq(isOpen ? null : index)}
                        className="w-full flex items-center justify-between text-left font-bold text-textPrimary hover:text-primary transition-colors py-2 focus:outline-none"
                      >
                        <span className="text-[12px] leading-snug">{faq.question}</span>
                        <ChevronDown 
                          size={16} 
                          className={`text-textMuted shrink-0 transition-transform duration-200 ${isOpen ? "transform rotate-180 text-primary" : ""}`} 
                        />
                      </button>
                      
                      <div 
                        className={`transition-all duration-200 overflow-hidden ${
                          isOpen ? "max-h-[200px] mt-2 opacity-100 pb-2" : "max-h-0 opacity-0 pointer-events-none"
                        }`}
                      >
                        <p className="text-[11px] text-textSecondary font-semibold leading-relaxed bg-[#F8F9FC] p-3.5 rounded-xl border border-border/50">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick Info Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-border/80 shadow-sm flex gap-4">
              <div className="w-9 h-9 bg-success/8 text-success flex items-center justify-center rounded-xl shrink-0">
                <FileText size={16} className="stroke-[2.5]" />
              </div>
              <div className="space-y-1">
                <h5 className="font-bold text-textPrimary text-xs uppercase tracking-wide">Co-Living Agreement</h5>
                <p className="text-[10px] text-textSecondary font-medium leading-relaxed">
                  Refer to your digital contract for complete terms, policies, notice periods, and security holdings.
                </p>
              </div>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-border/80 shadow-sm flex gap-4">
              <div className="w-9 h-9 bg-warning/8 text-warning flex items-center justify-center rounded-xl shrink-0">
                <AlertTriangle size={16} className="stroke-[2.5]" />
              </div>
              <div className="space-y-1">
                <h5 className="font-bold text-textPrimary text-xs uppercase tracking-wide">Emergency Support</h5>
                <p className="text-[10px] text-textSecondary font-medium leading-relaxed">
                  For immediate assistance regarding safety, lockouts, or critical water leaks, contact MGS desk directly.
                </p>
              </div>
            </div>
          </div>

        </div>

        {/* RIGHT COLUMN: Contact & Support Form (5 Cols) */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Raise a Support Ticket Form */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-sm space-y-4">
            <h3 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider flex items-center gap-2">
              <MessageSquare size={16} className="text-accent stroke-[2.5]" />
              Raise Support Ticket
            </h3>
            <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
              Submit a formal request to property owners
            </p>

            {ticketError && (
              <div className="p-3.5 bg-orange-50 border border-orange-200 rounded-xl text-xs font-semibold text-orange-900 leading-relaxed">
                {ticketError}
              </div>
            )}
            {success ? null : (
              <form onSubmit={handleSubmitTicket} className="space-y-4 pt-2">
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Support Category *</label>
                  <select 
                    value={ticketCategory}
                    onChange={(e) => setTicketCategory(e.target.value)}
                    className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors text-xs"
                  >
                    <option value="billing">Rent & Billing issue</option>
                    <option value="food">Food RSVP & Menu Feedback</option>
                    <option value="maintenance">Maintenance & Rooms</option>
                    <option value="security">Security & Biometrics</option>
                    <option value="wifi">High-speed Internet & Wi-Fi</option>
                    <option value="other">General Query / Feedback</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Subject *</label>
                  <input
                    type="text"
                    required
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder="e.g. Mismatch in other charges on May bill"
                    className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">Detailed Message *</label>
                  <textarea
                    required
                    rows={4}
                    value={ticketMessage}
                    onChange={(e) => setTicketMessage(e.target.value)}
                    placeholder="Describe your query or complaint in detail..."
                    className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors resize-none text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-accent hover:bg-accent/95 text-white py-3 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-sm outline-none flex items-center justify-center gap-1.5 disabled:opacity-60 text-xs"
                >
                  {submitting ? "Submitting..." : (
                    <>
                      <Send size={13} /> Submit Ticket
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Property Contact Cards */}
          <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-sm space-y-4">
            <h3 className="font-extrabold text-sm text-textPrimary uppercase tracking-wider flex items-center gap-2">
              <LifeBuoy size={16} className="text-primary stroke-[2.5]" />
              Support Contacts
            </h3>
            <p className="text-[10px] text-textMuted font-bold uppercase tracking-wider mt-0.5">
              Direct hotlines to property management
            </p>

            <div className="space-y-4 divide-y divide-border/60">
              {supportContacts.length === 0 && (
                <p className="text-xs font-semibold text-slate-500 leading-relaxed">
                  No support contacts are configured for this property yet.
                  Owners can add real contact details in Settings — until then,
                  reach your PG manager through the front desk.
                </p>
              )}
              {supportContacts.map((contact, idx) => (
                <div key={idx} className="pt-4 first:pt-0 space-y-3 font-semibold text-textSecondary">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-textPrimary font-extrabold text-xs">{contact.name}</h4>
                      <p className="text-[9px] text-textMuted uppercase tracking-wider mt-0.5">{contact.role}</p>
                    </div>
                    {idx === 1 && (
                      <span className="inline-flex items-center gap-1 text-[8px] font-extrabold px-2 py-0.5 bg-[#EDFDF3] text-[#34C759] rounded-full uppercase tracking-widest">
                        <Clock size={8} /> Active
                      </span>
                    )}
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Phone size={13} className="text-textMuted" />
                      <span className="font-mono">{contact.phone}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Mail size={13} className="text-textMuted" />
                      <span>{contact.email}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock size={13} className="text-textMuted" />
                      <span className="text-[10px] text-textMuted uppercase tracking-wider">Hours: {contact.hours}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
