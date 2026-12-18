"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useResidents } from "../../../../hooks/residents/useResidents";
import { ResidentFilters as FilterType, Resident } from "../../../../types";
import ResidentFilters from "../../../../components/residents/ResidentFilters";
import ResidentTable from "../../../../components/residents/ResidentTable";
import ResidentCard from "../../../../components/residents/ResidentCard";
import { Users, Home, AlertTriangle, IndianRupee } from "lucide-react";
import { useResidentStore } from "../../../../store/residentStore";
import api from "../../../../lib/axios";
import RecordPaymentModal from "../../../../components/financials/RecordPaymentModal";
import { usePayments } from "../../../../hooks/financials/usePayments";
import { RentPayment, RentInvoice } from "../../../../types/financials";

export default function ResidentsPage() {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"table" | "grid">("table");
  const [activeTab, setActiveTab] = useState<"active" | "past">("active");
  
  // States matching filters
  const [filters, setFilters] = useState<FilterType>({
    search: "",
    status: "all_active",
    floor: "all",
    purpose_of_stay: "all",
    sort_by: "name",
    sort_order: "asc",
  });

  // Calculate actual filters depending on tab
  const activeFilters = {
    ...filters,
    status: activeTab === "past" ? "checked_out" : filters.status,
  };

  const { data: residents, stats, isLoading } = useResidents(activeFilters);
  const { checkoutResident, giveNotice, deleteResident } = useResidentStore();
  const { recordPayment } = usePayments();

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<RentInvoice | null>(null);
  const [isFetchingInvoice, setIsFetchingInvoice] = useState(false);

  const handleAction = (action: string, resident: Resident) => {
    if (action === "checkout") {
      if (confirm(`Are you sure you want to check out ${resident.user.name}?`)) {
        api.post(`/residents/${resident.profile.id}/checkout`)
          .then(() => {
            checkoutResident(resident.profile.id);
            alert(`${resident.user.name} checked out successfully.`);
            window.location.reload();
          })
          .catch((err) => {
            console.error(err);
            alert("Failed to check out resident.");
          });
      }
    } else if (action === "delete") {
      if (confirm(`Are you sure you want to permanently delete ${resident.user.name}? This action cannot be undone and deletes all documents and history.`)) {
        api.delete(`/residents/${resident.profile.id}/hard`)
          .then(() => {
            deleteResident(resident.profile.id);
            alert("Resident permanently deleted.");
            window.location.reload();
          })
          .catch((err) => {
            console.error(err);
            alert("Failed to delete resident.");
          });
      }
    } else if (action === "notice") {
      const noticeDate = new Date().toISOString().split("T")[0];
      if (confirm(`Set notice period for ${resident.user.name} starting today?`)) {
        api.post(`/residents/${resident.profile.id}/notice`, { notice_date: noticeDate })
          .then(() => {
            giveNotice(resident.profile.id, noticeDate);
            alert(`Notice period set successfully for ${resident.user.name}.`);
            window.location.reload();
          })
          .catch((err) => {
            console.error(err);
            alert("Failed to set notice period.");
          });
      }
    } else if (action === "bulk_delete") {
      const ids = resident as unknown as string[];
      if (confirm(`Are you sure you want to permanently delete ${ids.length} residents? This cannot be undone.`)) {
        Promise.all(ids.map(id => api.delete(`/residents/${id}/hard`)))
          .then(() => {
            ids.forEach(id => deleteResident(id));
            alert(`${ids.length} residents permanently deleted.`);
            window.location.reload();
          })
          .catch(err => {
            console.error(err);
            alert("Some residents could not be deleted.");
          });
      }
    } else if (action === "meals") {
      router.push("/dashboard/food");
    } else if (action === "payment") {
      setIsFetchingInvoice(true);
      api.get("/financials/invoices", { params: { resident_id: resident.profile.id } })
        .then(res => {
          const invoices = res.data?.data?.invoices || [];
          // Find first unpaid/pending invoice
          const pendingInvoice = invoices.find((inv: any) => 
            ["sent", "overdue", "partially_paid", "draft"].includes(inv.status)
          );
          if (pendingInvoice) {
            // Map keys appropriately for the RecordPaymentModal
            setSelectedInvoice({
              id: pendingInvoice.id,
              invoice_number: pendingInvoice.invoice_number,
              resident_name: resident.user.name,
              total_amount: pendingInvoice.total_amount,
              due_date: pendingInvoice.due_date,
              status: pendingInvoice.status,
              pg_id: pendingInvoice.pg_id,
              resident_id: pendingInvoice.resident_id,
              rent_amount: pendingInvoice.rent_amount,
              meal_amount: pendingInvoice.meal_amount,
              other_charges: pendingInvoice.other_charges,
              discount: pendingInvoice.discount,
              late_fee: pendingInvoice.late_fee,
              billing_month: pendingInvoice.billing_month || (new Date().getMonth() + 1),
              billing_year: pendingInvoice.billing_year || new Date().getFullYear()
            });
            setShowPaymentModal(true);
          } else {
            alert(`No pending invoices found for ${resident.user.name}. Generate an invoice in the Financials tab first.`);
          }
        })
        .catch(err => {
          console.error(err);
          alert("Failed to load invoice information for payment.");
        })
        .finally(() => {
          setIsFetchingInvoice(false);
        });
    }
  };

  // Stats Card data
  const statCards = [
    {
      title: "Total Residents",
      value: stats.total_residents,
      icon: <Users size={20} className="text-[#4F7CFF]" />,
      bg: "bg-[#4F7CFF]/8",
      sub: `${stats.active} Active • ${stats.checked_out} Checked Out`,
    },
    {
      title: "Occupancy Rate",
      value: `${stats.occupancy_rate}%`,
      icon: <Home size={20} className="text-[#34C759]" />,
      bg: "bg-[#34C759]/8",
      sub: "Active occupancy rate",
    },
    {
      title: "In Notice Period",
      value: stats.notice_period,
      icon: <AlertTriangle size={20} className="text-[#FFB800]" />,
      bg: "bg-[#FFB800]/8",
      sub: "Vacating soon",
    },
    {
      title: "Pending Rents",
      value: new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(stats.pending_rents || 0),
      icon: <IndianRupee size={20} className="text-[#FF3B30]" />,
      bg: "bg-[#FF3B30]/8",
      sub: `${stats.overdue_reminders || 0} Overdue reminders`,
    },
  ];

  return (
    <div className="space-y-6 text-left">
      {/* Header and Title */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-textPrimary tracking-tight">Residents Management</h1>
          <p className="text-xs text-textSecondary">
            Onboard new residents, manage room occupancy, food plans, and track payments.
          </p>
        </div>
      </div>

      {/* Aggregate Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, i) => (
          <div
            key={i}
            className="bg-white p-5 rounded-2xl border border-border shadow-sm flex items-center justify-between transition-all hover:shadow-md select-none text-left"
          >
            <div className="space-y-1">
              <span className="text-[10px] text-textSecondary uppercase font-bold tracking-widest block">
                {card.title}
              </span>
              <span className="text-2xl font-extrabold text-textPrimary tracking-tight">
                {card.value}
              </span>
              <span className="text-[10px] text-textSecondary block font-medium">
                {card.sub}
              </span>
            </div>
            <div className={`p-3 rounded-xl ${card.bg} shrink-0`}>
              {card.icon}
            </div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 border-b border-border/80">
        <button
          onClick={() => setActiveTab("active")}
          className={`pb-3 text-sm font-bold border-b-2 transition-colors ${
            activeTab === "active"
              ? "border-[#4F7CFF] text-[#4F7CFF]"
              : "border-transparent text-textSecondary hover:text-textPrimary"
          }`}
        >
          Active Residents
        </button>
        <button
          onClick={() => setActiveTab("past")}
          className={`pb-3 text-sm font-bold border-b-2 transition-colors ${
            activeTab === "past"
              ? "border-[#4F7CFF] text-[#4F7CFF]"
              : "border-transparent text-textSecondary hover:text-textPrimary"
          }`}
        >
          Past Residents
        </button>
      </div>

      {/* Filter Block Component */}
      <ResidentFilters
        filters={filters}
        onFilterChange={(next) => setFilters(next)}
        onSearch={(q) => setFilters((prev) => ({ ...prev, search: q }))}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        totalCount={residents.length}
        isPastResidents={activeTab === "past"}
      />

      {/* Main Content Layout views */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-border p-12 text-center text-textSecondary font-bold animate-pulse">
          Loading residents...
        </div>
      ) : viewMode === "table" ? (
        <ResidentTable 
          residents={residents} 
          isLoading={isLoading} 
          onAction={handleAction} 
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {residents.map((res) => (
            <ResidentCard 
              key={res.profile.id} 
              resident={res} 
              onAction={handleAction} 
            />
          ))}
        </div>
      )}

      {/* Dynamic Payment Recording Modal connected to backend UPI/Cash POS checkout */}
      <RecordPaymentModal
        isOpen={showPaymentModal}
        onClose={() => { setShowPaymentModal(false); setSelectedInvoice(null); }}
        invoice={selectedInvoice}
        onRecord={async (invoiceId, amount, method, reference, notes, screenshotUrl) => {
          await recordPayment({
            invoice_id: invoiceId,
            amount_paid: amount,
            payment_method: method as RentPayment["payment_method"],
            transaction_reference: reference || undefined,
            receipt_screenshot: screenshotUrl || undefined,
            payment_date: new Date().toISOString().split("T")[0],
            notes: notes || undefined,
          });
          setShowPaymentModal(false);
          setSelectedInvoice(null);
          alert("Payment recorded successfully!");
        }}
      />
    </div>
  );
}
