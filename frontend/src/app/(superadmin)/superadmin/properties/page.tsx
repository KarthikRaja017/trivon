"use client";

import React, { useEffect, useState } from "react";
import api from "../../../../lib/axios";
import { CheckCircle2, XCircle, Clock } from "lucide-react";

interface Property {
  id: string;
  name: string;
  city: string;
  owner_name: string;
  approval_status: string;
  created_at: string;
  total_beds: number;
  subscription_plan: string;
  subscription_end_date: string | null;
}

export default function PropertiesAdminPage() {
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchProperties = async () => {
    setLoadError(null);
    try {
      const res = await api.get("/superadmin/properties");
      if (res.data.success) {
        setProperties(res.data.data);
      }
    } catch (err) {
      console.error(err);
      setLoadError("Properties could not be loaded. Please retry.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProperties();
  }, []);

  const handleAction = async (id: string, action: "approve" | "reject") => {
    try {
      await api.post(`/superadmin/properties/${id}/${action}`);
      fetchProperties();
    } catch (err) {
      console.error(err);
      setLoadError(`Property could not be ${action === "approve" ? "approved" : "rejected"}. Please retry.`);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" aria-label="Loading">
        <div className="h-16 w-72 rounded-2xl bg-white border border-slate-200" />
        <div className="h-80 rounded-2xl bg-white border border-slate-200" />
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fadeIn select-none">
      <div>
        <h1 className="text-3xl font-black text-textPrimary tracking-tight mb-2">Property Approvals</h1>
        <p className="text-textSecondary font-medium">Review and approve new property registrations.</p>
      </div>

      {loadError && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl">
          <p className="text-xs font-bold text-red-700">{loadError}</p>
          <button type="button" onClick={fetchProperties}
            className="shrink-0 bg-red-500 hover:bg-red-600 text-white font-bold text-xs uppercase tracking-wider px-4 py-2.5 rounded-xl">
            Retry
          </button>
        </div>
      )}

      <div className="bg-white border border-border/80 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#F8F9FC] text-textSecondary uppercase text-[10px] font-black tracking-widest border-b border-border/80">
              <tr>
                <th className="px-6 py-4">Property</th>
                <th className="px-6 py-4">Owner</th>
                <th className="px-6 py-4">Location</th>
                <th className="px-6 py-4">Capacity</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Plan</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/80">
              {properties.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-textMuted font-medium">
                    No properties found.
                  </td>
                </tr>
              ) : (
                properties.map((p) => (
                  <tr key={p.id} className="hover:bg-hoverBg transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-bold text-textPrimary">{p.name}</p>
                    </td>
                    <td className="px-6 py-4 font-medium text-textSecondary">{p.owner_name}</td>
                    <td className="px-6 py-4 text-textSecondary">{p.city}</td>
                    <td className="px-6 py-4 text-textSecondary">{p.total_beds} Beds</td>
                    <td className="px-6 py-4">
                      {p.approval_status === "pending_approval" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FFF8ED] text-[#FFB800] text-[10px] font-black uppercase tracking-widest border border-[#FFB800]/20">
                          <Clock size={12} /> Pending
                        </span>
                      ) : p.approval_status === "active" ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#EDFDF3] text-[#34C759] text-[10px] font-black uppercase tracking-widest border border-[#34C759]/20">
                          <CheckCircle2 size={12} /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FFF1F0] text-[#FF3B30] text-[10px] font-black uppercase tracking-widest border border-[#FF3B30]/20">
                          <XCircle size={12} /> Rejected
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <span className={`inline-flex self-start items-center px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border ${
                          p.subscription_plan === 'free' ? 'bg-gray-100 text-textSecondary border-border/80' : 'bg-primary/10 text-primary border-primary/20'
                        }`}>
                          {p.subscription_plan}
                        </span>
                        {p.subscription_end_date ? (
                          <span className="text-[10px] text-textMuted font-bold">
                            Expires: {new Date(p.subscription_end_date).toLocaleDateString()}
                          </span>
                        ) : (
                          <span className="text-[10px] text-textMuted font-bold">Lifetime</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {p.approval_status === "pending_approval" && (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleAction(p.id, "reject")}
                            className="p-1.5 text-error hover:bg-error/10 rounded-lg transition-colors outline-none"
                            title="Reject"
                          >
                            <XCircle size={18} />
                          </button>
                          <button
                            onClick={() => handleAction(p.id, "approve")}
                            className="p-1.5 text-success hover:bg-success/10 rounded-lg transition-colors outline-none"
                            title="Approve"
                          >
                            <CheckCircle2 size={18} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
