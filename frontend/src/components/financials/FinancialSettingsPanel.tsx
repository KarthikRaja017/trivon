"use client";

import React, { useState, useEffect } from "react";
import { useGetFinancialSettings, useUpdateFinancialSettings, FinancialSettings } from "../../hooks/financials/useFinancialSettings";
import { Settings, Save, Loader2, DollarSign, Percent, Calendar, QrCode, User } from "lucide-react";
import LoadingSpinner from "../ui/LoadingSpinner";

export default function FinancialSettingsPanel() {
  const { data: settings, isLoading, refetch } = useGetFinancialSettings();
  const updateSettingsMutation = useUpdateFinancialSettings();

  const [formData, setFormData] = useState<Partial<FinancialSettings>>({});

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleSave = async () => {
    try {
      await updateSettingsMutation.mutateAsync(formData);
      refetch();
    } catch (err: any) {
      alert("Failed to save financial settings");
    }
  };

  if (isLoading) return <LoadingSpinner size="lg" />;

  return (
    <div className="bg-white p-6 rounded-[24px] border border-border/80 shadow-[0_4px_20px_rgba(0,0,0,0.015)] select-none">
      <div className="flex items-center gap-2 mb-8">
        <div className="w-10 h-10 bg-accent/10 text-accent rounded-xl flex items-center justify-center">
          <Settings size={18} />
        </div>
        <div>
          <h3 className="font-black text-textPrimary text-base">Global Financial Settings</h3>
          <p className="text-[10px] text-textMuted font-bold uppercase tracking-widest mt-0.5">
            Configure invoice rules, taxes, and dashboard visibility
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Invoice & Fee Rules */}
        <div className="space-y-6">
          <h4 className="font-bold text-sm text-textPrimary border-b border-border/60 pb-2">
            Invoice Rules & Defaults
          </h4>
          
          <div className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                Default Rent Due Day
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Calendar size={14} className="text-textMuted" />
                </div>
                <input
                  type="number"
                  min="1"
                  max="28"
                  value={formData.default_rent_due_day || 5}
                  onChange={(e) => setFormData({...formData, default_rent_due_day: parseInt(e.target.value) || 1})}
                  className="w-full bg-[#FFFDFB] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-accent transition-colors"
                />
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[10px] font-bold text-textMuted">
                  OF THE MONTH
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                Late Fee Percentage
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Percent size={14} className="text-textMuted" />
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={formData.late_fee_percent || 0}
                  onChange={(e) => setFormData({...formData, late_fee_percent: parseFloat(e.target.value) || 0})}
                  className="w-full bg-[#FFFDFB] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-accent transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                Tax Percentage (GST/VAT)
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Percent size={14} className="text-textMuted" />
                </div>
                <input
                  type="number"
                  step="0.01"
                  value={formData.tax_percent || 0}
                  onChange={(e) => setFormData({...formData, tax_percent: parseFloat(e.target.value) || 0})}
                  className="w-full bg-[#FFFDFB] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-accent transition-colors"
                />
              </div>
            </div>
            
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                Currency Symbol
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <DollarSign size={14} className="text-textMuted" />
                </div>
                <input
                  type="text"
                  maxLength={5}
                  value={formData.currency_symbol || "₹"}
                  onChange={(e) => setFormData({...formData, currency_symbol: e.target.value})}
                  className="w-full bg-[#FFFDFB] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-accent transition-colors"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Custom Summary Layout */}
        <div className="space-y-6">
          <h4 className="font-bold text-sm text-textPrimary border-b border-border/60 pb-2">
            Dashboard Customization
          </h4>
          
          <div className="space-y-4">
            <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-border/50 hover:bg-[#FFFDFB] transition-colors">
              <input 
                type="checkbox" 
                checked={formData.show_net_profit !== false}
                onChange={(e) => setFormData({...formData, show_net_profit: e.target.checked})}
                className="mt-1 accent-accent w-4 h-4"
              />
              <div>
                <span className="block text-xs font-bold text-textPrimary">Show Net Profit Metrics</span>
                <span className="block text-[10px] font-semibold text-textMuted mt-0.5">Displays calculated profit (Revenue - Expenses) on the main dashboard. Turn off if staff should not see profits.</span>
              </div>
            </label>

            <label className="flex items-start gap-3 cursor-pointer p-3 rounded-xl border border-border/50 hover:bg-[#FFFDFB] transition-colors">
              <input 
                type="checkbox" 
                checked={formData.show_pending_dues !== false}
                onChange={(e) => setFormData({...formData, show_pending_dues: e.target.checked})}
                className="mt-1 accent-accent w-4 h-4"
              />
              <div>
                <span className="block text-xs font-bold text-textPrimary">Show Pending Dues Alerts</span>
                <span className="block text-[10px] font-semibold text-textMuted mt-0.5">Highlights unpaid invoices prominently on the summary screen.</span>
              </div>
            </label>
          </div>

          <h4 className="font-bold text-sm text-textPrimary border-b border-border/60 pb-2 mt-6">
            Owner UPI Credentials (QR Checkout)
          </h4>
          
          <div className="space-y-4 mt-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-[#FF8433] uppercase tracking-wider">
                UPI Address / VPA ID
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <QrCode size={14} className="text-textMuted" />
                </div>
                <input
                  type="text"
                  placeholder="e.g. owner@okhdfcbank"
                  value={formData.owner_upi_id || ""}
                  onChange={(e) => setFormData({...formData, owner_upi_id: e.target.value})}
                  className="w-full bg-[#FFFDFB] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-accent transition-colors font-mono"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-bold text-textSecondary uppercase tracking-wider">
                Payee Legal Name
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <User size={14} className="text-textMuted" />
                </div>
                <input
                  type="text"
                  placeholder="e.g. Ramesh Iyer"
                  value={formData.owner_upi_name || ""}
                  onChange={(e) => setFormData({...formData, owner_upi_name: e.target.value})}
                  className="w-full bg-[#FFFDFB] border border-border/80 pl-10 pr-4 py-2.5 rounded-xl text-xs font-semibold outline-none focus:border-accent transition-colors"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-border/60 flex justify-end">
        <button
          onClick={handleSave}
          disabled={updateSettingsMutation.isPending}
          className="flex items-center gap-2 px-6 py-3 bg-accent hover:bg-accent/90 text-white rounded-xl text-xs font-extrabold uppercase tracking-widest transition-all outline-none disabled:opacity-50 shadow-[0_4px_15px_rgba(255,140,66,0.2)]"
        >
          {updateSettingsMutation.isPending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          Save Configuration
        </button>
      </div>
    </div>
  );
}
