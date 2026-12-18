import React from "react";
import { Check, X, Calendar, ClipboardList } from "lucide-react";
import { MealAttendance } from "../../types/food";

interface AttendanceSummaryTableProps {
  attendance: MealAttendance[];
  isLoading?: boolean;
  totalItems?: number;
  page?: number;
  totalPages?: number;
  onPageChange?: (newPage: number) => void;
}

export default function AttendanceSummaryTable({
  attendance,
  isLoading = false,
  totalItems = 0,
  page = 1,
  totalPages = 1,
  onPageChange,
}: AttendanceSummaryTableProps) {
  
  const formatTableDate = (dateStr: string) => {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(dateStr));
  };

  return (
    <div className="bg-white rounded-card border border-border/80 shadow-[0_1px_3px_rgba(0,0,0,0.08)] select-none overflow-hidden flex flex-col justify-between min-h-[380px]">
      
      {/* Table Title and Banner */}
      <div className="p-5 border-b border-border/60 flex items-center justify-between">
        <div>
          <h4 className="text-sm font-bold text-textPrimary uppercase tracking-wider">
            Meal Attendance Roster
          </h4>
          <p className="text-[11px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
            Log sheets and verification tracking
          </p>
        </div>
        <ClipboardList size={16} className="text-textMuted" />
      </div>

      {/* Main Roster Panel */}
      <div className="flex-1 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border/60 text-[10px] font-extrabold uppercase tracking-widest text-textSecondary bg-[#FFFDFB]">
              <th className="py-3.5 px-5">Date</th>
              <th className="py-3.5 px-5">Meal Session</th>
              <th className="py-3.5 px-5 text-center">Expected</th>
              <th className="py-3.5 px-5 text-center">Claimed</th>
              <th className="py-3.5 px-5 text-center">Missed</th>
              <th className="py-3.5 px-5 text-center">Fulfilment</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border/40 text-xs font-semibold text-textPrimary">
            {isLoading ? (
              /* Table skeleton loaders */
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-4 px-5"><div className="h-3 w-20 bg-gray-100 rounded-full" /></td>
                  <td className="py-4 px-5"><div className="h-3 w-16 bg-gray-100 rounded-full" /></td>
                  <td className="py-4 px-5 text-center"><div className="h-3 w-8 bg-gray-100 rounded-full mx-auto" /></td>
                  <td className="py-4 px-5 text-center"><div className="h-3 w-8 bg-gray-100 rounded-full mx-auto" /></td>
                  <td className="py-4 px-5 text-center"><div className="h-3 w-8 bg-gray-100 rounded-full mx-auto" /></td>
                  <td className="py-4 px-5 text-center"><div className="h-4 w-12 bg-gray-100 rounded-full mx-auto" /></td>
                </tr>
              ))
            ) : attendance.length === 0 ? (
              /* Empty state row mapping */
              <tr>
                <td colSpan={6} className="py-12 px-5 text-center">
                  <ClipboardList size={32} className="text-textMuted mx-auto stroke-[1.5]" />
                  <span className="block text-xs font-bold text-textSecondary uppercase tracking-wider mt-2.5">
                    No Attendance Logged Yet
                  </span>
                  <span className="block text-[10px] text-textMuted mt-0.5">
                    Daily check-ins will automatically populate this sheet
                  </span>
                </td>
              </tr>
            ) : (
              attendance.map((log) => {
                const claimRate = log.total_expected > 0 
                  ? Math.round((log.total_claimed / log.total_expected) * 100)
                  : 0;

                // Color classes for attendance rates
                let rateColor = "bg-[#FFEDEF] text-[#DC2626]";
                if (claimRate >= 90) {
                  rateColor = "bg-[#E6F7EC] text-[#16A34A]";
                } else if (claimRate >= 70) {
                  rateColor = "bg-[#FFF6E0] text-[#D97706]";
                }

                return (
                  <tr key={log.id} className="hover:bg-[#FFFDFB]/40 transition-colors">
                    <td className="py-3 px-5 flex items-center gap-2 text-textSecondary font-medium">
                      <Calendar size={12} className="text-textMuted" />
                      <span>{formatTableDate(log.date)}</span>
                    </td>
                    <td className="py-3 px-5">
                      <span className="capitalize font-bold text-textPrimary">{log.meal_type}</span>
                    </td>
                    <td className="py-3 px-5 text-center font-bold text-textSecondary">{log.total_expected}</td>
                    <td className="py-3 px-5 text-center font-extrabold text-[#16A34A]">{log.total_claimed}</td>
                    <td className="py-3 px-5 text-center font-bold text-[#DC2626]">{log.total_missed}</td>
                    <td className="py-3 px-5 text-center">
                      <span className={`inline-block text-[10px] font-extrabold uppercase tracking-widest py-0.5 px-2 rounded-full ${rateColor}`}>
                        {claimRate}%
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && onPageChange && (
        <div className="p-4 border-t border-border/60 bg-[#FFFDFB]/30 flex items-center justify-between gap-4">
          <span className="text-[10px] text-textMuted font-bold uppercase tracking-wider">
            Page {page} of {totalPages} ({totalItems} sessions)
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onPageChange(page - 1)}
              disabled={page === 1 || isLoading}
              className="py-1.5 px-3 rounded-lg border border-border/80 bg-white hover:bg-gray-50 text-textSecondary disabled:opacity-40 disabled:hover:bg-white font-bold text-[10px] uppercase tracking-wider transition-colors outline-none"
            >
              Previous
            </button>
            <button
              onClick={() => onPageChange(page + 1)}
              disabled={page === totalPages || isLoading}
              className="py-1.5 px-3 rounded-lg border border-border/80 bg-white hover:bg-gray-50 text-textSecondary disabled:opacity-40 disabled:hover:bg-white font-bold text-[10px] uppercase tracking-wider transition-colors outline-none"
            >
              Next
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
