import React from "react";
import { Resident } from "../../types";
import { UserCheck, IndianRupee, Utensils, AlertTriangle, ShieldCheck, DoorOpen, Activity } from "lucide-react";
import { useResidentActivities } from "../../hooks/residents/useResidentActivities";

interface ResidentActivityTabProps {
  resident: Resident;
}

export default function ResidentActivityTab({ resident }: ResidentActivityTabProps) {
  const { profile } = resident;
  const { activities, isLoading } = useResidentActivities(profile.id);

  // Helper to map backend activity types to UI icons and colors
  const getActivityStyling = (type: string) => {
    switch (type) {
      case "payment":
        return { icon: <IndianRupee size={14} />, colorClass: "bg-success/10 text-success border-success/20" };
      case "notice":
        return { icon: <AlertTriangle size={14} />, colorClass: "bg-amber-100 text-amber-600 border-amber-200" };
      case "document":
        return { icon: <ShieldCheck size={14} />, colorClass: "bg-purple-100 text-purple-600 border-purple-200" };
      case "onboard":
        return { icon: <UserCheck size={14} />, colorClass: "bg-[#FF6B00]/15 text-[#FF6B00] border-[#FF6B00]/30" };
      case "meal":
        return { icon: <Utensils size={14} />, colorClass: "bg-orange-100 text-orange-600 border-orange-200" };
      case "room_shift":
        return { icon: <DoorOpen size={14} />, colorClass: "bg-pink-100 text-pink-600 border-pink-200" };
      default:
        return { icon: <Activity size={14} />, colorClass: "bg-gray-100 text-gray-600 border-gray-200" };
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-12">
        <div className="w-6 h-6 border-2 border-[#FF6B00] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  // Combine fetched activities with the active notice period (if any)
  const events = activities.map(a => ({ ...a, ...getActivityStyling(a.type) }));
  // Fallback if empty
  if (events.length === 0) {
    events.push({
      id: "fallback-onboard",
      type: "onboard",
      title: "Resident Profile Created",
      description: `Initial profile record created for resident in Room ${resident.room?.room_number || "—"}.`,
      date: `${profile.check_in_date}T10:00:00Z`,
      ...getActivityStyling("onboard")
    });
  }

  return (
    <div className="space-y-6 text-left">
      <div>
        <h3 className="text-base font-bold text-textPrimary">Chronological Activity Log</h3>
        <p className="text-xs text-textSecondary">
          Detailed timeline of changes, rent payments, mess updates, and notifications for this resident.
        </p>
      </div>

      <div className="relative pl-6 border-l-2 border-border/80 ml-4 space-y-6 pt-2">
        {events.map((ev) => (
          <div key={ev.id} className="relative group text-left animate-fadeIn">
            {/* Timeline Connector Dot */}
            <div className={`absolute -left-[35px] top-1 w-6 h-6 rounded-full flex items-center justify-center border text-[10px] bg-white transition-all shadow-sm group-hover:scale-110 ${ev.colorClass}`}>
              {ev.icon}
            </div>

            <div>
              <div className="flex flex-wrap items-baseline gap-2">
                <h4 className="text-sm font-extrabold text-textPrimary tracking-tight">
                  {ev.title}
                </h4>
                <span className="text-[10px] font-bold text-textMuted tracking-wide">
                  {new Date(ev.date).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>
              <p className="text-xs text-textSecondary leading-relaxed mt-1 max-w-2xl font-medium">
                {ev.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
