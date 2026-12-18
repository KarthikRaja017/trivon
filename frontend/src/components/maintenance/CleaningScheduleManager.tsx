"use client";

import React, { useState, useEffect } from "react";
import { Calendar, UserPlus, Clock, Trash2, CheckCircle, Plus, X, Sparkles, Edit2, Check, RefreshCw, AlertCircle } from "lucide-react";
import api from "../../lib/axios";
import { usePGStore } from "../../store/pgStore";
import Portal from "../ui/Portal";

export default function CleaningScheduleManager() {
  const currentPG = usePGStore((state) => state.currentPG);

  const [tasks, setTasks] = useState<any[]>([]);
  const [weeklyPlans, setWeeklyPlans] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  // Tab state: "timeline" or "weekly"
  const [cleaningTab, setCleaningTab] = useState<"timeline" | "weekly">("timeline");

  // Single task modal state
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [targetType, setTargetType] = useState<"room" | "common">("room");
  const [roomId, setRoomId] = useState("");
  const [commonArea, setCommonArea] = useState("Kitchen");
  const [assignedStaffId, setAssignedStaffId] = useState("");
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().split("T")[0]);
  const [timeSlot, setTimeSlot] = useState("Morning (9AM-12PM)");
  const [priority, setPriority] = useState("medium");
  const [submitting, setSubmitting] = useState(false);

  // Weekly plan modal state
  const [isWeeklyModalOpen, setIsWeeklyModalOpen] = useState(false);
  const [weeklyPlanId, setWeeklyPlanId] = useState<string | null>(null);
  const [weeklyFloor, setWeeklyFloor] = useState<number>(0);
  const [weeklyStaffId, setWeeklyStaffId] = useState("");
  const [weeklyTimeSlot, setWeeklyTimeSlot] = useState("Morning (9AM-12PM)");
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [weeklySubmitting, setWeeklySubmitting] = useState(false);
  
  // Reschedule state
  const [rescheduleTaskId, setRescheduleTaskId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState("");
  const [rescheduleTimeSlot, setRescheduleTimeSlot] = useState("Morning (9AM-12PM)");
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);

  const timeSlots = [
    "Morning (9AM-12PM)",
    "Afternoon (1PM-4PM)",
    "Evening (5PM-8PM)",
  ];

  const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const commonAreas = ["Kitchen", "Lobby", "Dining Hall", "Bathrooms", "Terrace", "Gym", "Corridors", "Floor 0 Common Area", "Floor 1 Common Area", "Floor 2 Common Area", "Floor 3 Common Area", "Floor 4 Common Area"];

  const fetchRosterData = async () => {
    setLoading(true);
    try {
      const [tasksRes, weeklyRes, staffRes, roomsRes, vendorsRes] = await Promise.all([
        api.get("/maintenance/cleaning"),
        api.get("/maintenance/cleaning/weekly"),
        api.get("/staff"),
        api.get(`/rooms/${currentPG?.id}`),
        api.get("/maintenance/vendors"),
      ]);

      if (tasksRes.data?.data) setTasks(tasksRes.data.data);
      if (weeklyRes.data?.data) setWeeklyPlans(weeklyRes.data.data);

      const staffList = staffRes.data?.data || [];
      const vendorsList = vendorsRes.data?.data || (Array.isArray(vendorsRes.data) ? vendorsRes.data : []);
      const cleaningVendors = vendorsList
        .filter((v: any) => v.specialty === "cleaning")
        .map((v: any) => ({
          id: v.id,
          name: `${v.name} (Vendor)`,
          role_title: "Cleaning Contractor"
        }));

      const combinedHousekeepers = [...staffList, ...cleaningVendors];
      setStaff(combinedHousekeepers);
      
      const rList = roomsRes.data?.data || (Array.isArray(roomsRes.data) ? roomsRes.data : []);
      setRooms(rList);
      
      if (rList.length > 0) setRoomId(rList[0].id);
      if (combinedHousekeepers.length > 0) {
        setAssignedStaffId(combinedHousekeepers[0].id);
        setWeeklyStaffId(combinedHousekeepers[0].id);
      }
    } catch (err) {
      console.error("Failed to load cleaning roster details:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentPG?.id) {
      fetchRosterData();
    }
  }, [currentPG?.id]);

  // Handle schedule single duty
  const handleScheduleTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        room_id: targetType === "room" ? roomId : null,
        common_area: targetType === "common" ? commonArea : null,
        assigned_staff_id: assignedStaffId || null,
        scheduled_date: scheduledDate,
        time_slot: timeSlot,
        priority,
      };

      await api.post("/maintenance/cleaning", payload);
      setIsTaskModalOpen(false);
      fetchRosterData();
    } catch (err) {
      console.error("Failed to create cleaning task:", err);
    } finally {
      setSubmitting(false);
    }
  };

  // Handle schedule/edit weekly template
  const handleSaveWeeklyPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedDays.length === 0) {
      alert("Please select at least one day for the weekly schedule.");
      return;
    }
    setWeeklySubmitting(true);
    try {
      const payload = {
        floor: weeklyFloor,
        days_of_week: selectedDays.join(","),
        assigned_staff_id: weeklyStaffId || null,
        time_slot: weeklyTimeSlot,
      };

      if (weeklyPlanId) {
        await api.put(`/maintenance/cleaning/weekly/${weeklyPlanId}`, payload);
      } else {
        await api.post("/maintenance/cleaning/weekly", payload);
      }

      setIsWeeklyModalOpen(false);
      setWeeklyPlanId(null);
      setSelectedDays([]);
      fetchRosterData();
    } catch (err) {
      console.error("Failed to save weekly schedule plan:", err);
    } finally {
      setWeeklySubmitting(false);
    }
  };

  const handleUpdateStatus = async (id: string, nextStatus: string) => {
    try {
      await api.put(`/maintenance/cleaning/${id}`, { status: nextStatus });
      fetchRosterData();
    } catch (err) {
      console.error("Failed to update cleaning task status:", err);
    }
  };

  const handleReschedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTaskId) return;
    setRescheduleSubmitting(true);
    try {
      await api.put(`/maintenance/cleaning/${rescheduleTaskId}`, {
        status: "scheduled",
        scheduled_date: rescheduleDate,
        time_slot: rescheduleTimeSlot,
      });
      setRescheduleTaskId(null);
      fetchRosterData();
    } catch (err) {
      console.error("Failed to reschedule task:", err);
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const handleDeleteTask = async (id: string) => {
    if (!confirm("Are you sure you want to delete this cleaning schedule?")) return;
    try {
      await api.delete(`/maintenance/cleaning/${id}`);
      fetchRosterData();
    } catch (err) {
      console.error("Failed to delete cleaning task:", err);
    }
  };

  const handleDeleteWeeklyPlan = async (id: string) => {
    if (!confirm("Are you sure you want to delete this weekly schedule? This will not delete previously generated cleanings but will stop future ones.")) return;
    try {
      await api.delete(`/maintenance/cleaning/weekly/${id}`);
      fetchRosterData();
    } catch (err) {
      console.error("Failed to delete weekly schedule:", err);
    }
  };

  const handleEditWeeklyPlan = (plan: any) => {
    setWeeklyPlanId(plan.id);
    setWeeklyFloor(plan.floor);
    setWeeklyStaffId(plan.assigned_staff_id || "");
    setWeeklyTimeSlot(plan.time_slot);
    setSelectedDays(plan.days_of_week.split(","));
    setIsWeeklyModalOpen(true);
  };

  const toggleDay = (day: string) => {
    if (selectedDays.includes(day)) {
      setSelectedDays(selectedDays.filter((d) => d !== day));
    } else {
      setSelectedDays([...selectedDays, day]);
    }
  };

  const getPriorityBadge = (prio: string) => {
    let bg = "bg-gray-100 text-gray-700";
    if (prio === "high") bg = "bg-orange-50 text-orange-600";
    if (prio === "medium") bg = "bg-[#FFF8ED] text-[#FFB800]";
    if (prio === "low") bg = "bg-[#EDFDF3] text-[#34C759]";
    return (
      <span className={`text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full select-none ${bg}`}>
        {prio}
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    let bg = "bg-gray-100 text-gray-700";
    if (status === "scheduled") bg = "bg-sky-50 text-sky-600";
    if (status === "in_progress") bg = "bg-primary/8 text-primary";
    if (status === "completed") bg = "bg-[#EDFDF3] text-[#34C759]";
    if (status === "cancelled") bg = "bg-[#FFF1F0] text-[#FF3B30]";
    if (status === "rejected") bg = "bg-[#FFF1F0] text-[#FF3B30]";
    return (
      <span className={`text-[8px] font-extrabold uppercase tracking-widest px-2.5 py-0.5 rounded-full select-none ${bg}`}>
        {status.replace("_", " ")}
      </span>
    );
  };

  // Filter today's tasks
  const todayStr = new Date().toISOString().split("T")[0];
  const todayTasks = tasks.filter((t) => t.scheduled_date === todayStr);

  return (
    <div className="space-y-6 font-sans text-xs select-none">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-border/80 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-textPrimary text-sm uppercase tracking-wider flex items-center gap-2">
            <Sparkles size={16} className="text-[#34C759]" />
            Housekeeping & Cleaning Planner
          </h3>
          <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
            Manage deep cleanings, floor templates, and daily duties
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Tab Selector */}
          <div className="bg-[#F8F9FC] border border-border/60 rounded-xl p-1 flex items-center">
            <button
              type="button"
              onClick={() => setCleaningTab("timeline")}
              className={`px-3.5 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all ${
                cleaningTab === "timeline" ? "bg-white text-primary shadow-sm" : "text-textMuted hover:text-textSecondary"
              }`}
            >
              Timeline Schedules
            </button>
            <button
              type="button"
              onClick={() => setCleaningTab("weekly")}
              className={`px-3.5 py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wider transition-all ${
                cleaningTab === "weekly" ? "bg-white text-primary shadow-sm" : "text-textMuted hover:text-textSecondary"
              }`}
            >
              Weekly Floor Plans
            </button>
          </div>

          {cleaningTab === "timeline" ? (
            <button
              onClick={() => setIsTaskModalOpen(true)}
              className="flex items-center justify-center gap-2 bg-accent hover:bg-accent/90 text-white px-4 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-sm outline-none"
            >
              <Plus size={14} />
              Schedule Cleaning
            </button>
          ) : (
            <button
              onClick={() => {
                setWeeklyPlanId(null);
                setWeeklyFloor(0);
                setSelectedDays([]);
                setIsWeeklyModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 bg-primary hover:bg-primary/90 text-white px-4 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors shadow-sm outline-none"
            >
              <Plus size={14} />
              Roster Weekly Plan
            </button>
          )}
        </div>
      </div>

      {/* ── TODAY'S CLEANING DESK (URGENT HIGHLIGHT) ── */}
      {cleaningTab === "timeline" && (
        <div className="bg-white rounded-2xl border border-border/80 p-5 shadow-sm space-y-4">
          <div className="flex items-center gap-2 border-b border-border/60 pb-3">
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent"></span>
            </span>
            <h4 className="font-extrabold text-textPrimary text-xs uppercase tracking-wider">
              Today's Cleaning Desk
            </h4>
            <span className="text-textMuted text-[10px]">·</span>
            <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
              {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
            </p>
          </div>

          {todayTasks.length === 0 ? (
            <div className="flex items-center gap-2.5 p-4 bg-hoverBg/25 border border-border/60 rounded-xl text-textSecondary font-semibold">
              <AlertCircle size={16} className="text-textMuted" />
              <span>No floors or rooms scheduled for cleaning today. Setup a weekly plan or schedule one!</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {todayTasks.map((t) => (
                <div
                  key={t.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between transition-all ${
                    t.status === "completed"
                      ? "bg-[#EDFDF3]/20 border-[#34C759]/30"
                      : t.status === "rejected"
                      ? "bg-[#FFF1F0]/20 border-[#FF3B30]/30"
                      : t.status === "in_progress"
                      ? "bg-[#EEF3FF]/30 border-[#4F7CFF]/30"
                      : "bg-[#F8F9FC]/40 border-border/80"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between pb-2.5 border-b border-border/40">
                      <div>
                        <h5 className="font-black text-textPrimary text-xs">
                          {t.room_number ? `Room ${t.room_number}` : t.common_area}
                        </h5>
                        <p className="text-[8px] font-extrabold text-textMuted uppercase tracking-wider mt-0.5">
                          {t.room_number ? "Room Deep Clean" : "Floor Service Area"}
                        </p>
                      </div>
                      {getStatusBadge(t.status)}
                    </div>

                    <div className="py-2.5 space-y-1.5 font-bold text-textSecondary text-[10px]">
                      <div className="flex items-center gap-1.5">
                        <Clock size={11} className="text-textMuted" />
                        <span>{t.time_slot}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <UserPlus size={11} className="text-textMuted" />
                        <span>Cleaner: {t.staff_name || "Unassigned"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Immediate Action Buttons */}
                  <div className="flex items-center gap-1.5 pt-2 border-t border-border/40">
                    {t.status !== "completed" && t.status !== "rejected" ? (
                      <>
                        <button
                          onClick={() => handleUpdateStatus(t.id, "completed")}
                          className="flex-1 py-1.5 bg-[#34C759] hover:bg-[#34C759]/90 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-colors outline-none flex items-center justify-center gap-1"
                        >
                          <Check size={10} className="stroke-[3]" />
                          Done
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(t.id, "rejected")}
                          className="flex-1 py-1.5 bg-[#FF3B30] hover:bg-[#FF3B30]/90 text-white rounded-lg text-[9px] font-black uppercase tracking-wider transition-colors outline-none"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => {
                            setRescheduleTaskId(t.id);
                            setRescheduleDate(t.scheduled_date);
                            setRescheduleTimeSlot(t.time_slot);
                          }}
                          className="py-1.5 px-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-lg text-[9px] font-bold uppercase tracking-wider transition-colors outline-none"
                        >
                          Reschedule
                        </button>
                      </>
                    ) : t.status === "completed" ? (
                      <span className="w-full text-center text-[9px] font-extrabold text-[#34C759] uppercase tracking-wider py-1.5 bg-[#EDFDF3]/40 border border-[#34C759]/30 rounded-lg">
                        Completed Successfully ✓
                      </span>
                    ) : (
                      <span className="w-full text-center text-[9px] font-extrabold text-[#FF3B30] uppercase tracking-wider py-1.5 bg-[#FFF1F0]/40 border border-[#FF3B30]/30 rounded-lg">
                        Cleaning Rejected ✗
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── MAIN TABS CONTENT AREA ── */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
        </div>
      ) : cleaningTab === "timeline" ? (
        /* ── TIMELINE SCHEDULES VIEW ── */
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-1">
            <h4 className="font-extrabold text-textPrimary text-xs uppercase tracking-wider">
              Housekeeping Roster Timeline
            </h4>
            <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
              {tasks.length} total tasks scheduled
            </p>
          </div>

          {tasks.length === 0 ? (
            <div className="bg-white rounded-2xl border border-border/80 p-12 text-center shadow-sm">
              <div className="w-12 h-12 bg-success/8 text-success flex items-center justify-center rounded-full mx-auto mb-4">
                <CheckCircle size={22} />
              </div>
              <h5 className="font-bold text-textPrimary text-sm uppercase tracking-wider">Property Clean!</h5>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-1">
                No housekeeping duties scheduled. Add a new task above!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {tasks.map((task) => {
                const formattedDate = new Date(task.scheduled_date).toLocaleDateString("en-IN", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                });

                return (
                  <div
                    key={task.id}
                    className="bg-white rounded-2xl border border-border/80 shadow-sm p-4 flex flex-col justify-between hover:shadow-md transition-all relative overflow-hidden"
                  >
                    <div>
                      <div className="flex items-center justify-between pb-3 border-b border-border/60">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-success/10 text-success flex items-center justify-center font-bold text-xs shrink-0">
                            🧹
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-textPrimary text-sm truncate">
                              {task.room_number ? `Room ${task.room_number}` : task.common_area}
                            </h4>
                            <span className="text-[9px] font-extrabold text-textMuted uppercase tracking-widest block mt-0.5 leading-none">
                              {task.room_number ? "Resident Room Deep Clean" : "Common Space Service"}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {getPriorityBadge(task.priority)}
                          {getStatusBadge(task.status)}
                        </div>
                      </div>

                      <div className="py-3 space-y-2 font-semibold text-textSecondary">
                        <div className="flex items-center gap-2">
                          <Calendar size={13} className="text-textMuted stroke-[2.3]" />
                          <span>{formattedDate}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock size={13} className="text-textMuted stroke-[2.3]" />
                          <span>{task.time_slot}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <UserPlus size={13} className="text-textMuted stroke-[2.3]" />
                          <span>Staff: {task.staff_name || "Unassigned"}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ── WEEKLY FLOOR CLEANING PLANNER VIEW ── */
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-1">
            <h4 className="font-extrabold text-textPrimary text-xs uppercase tracking-wider">
              Weekly Floor Cleaning Roster Templates
            </h4>
            <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider">
              {weeklyPlans.length} active weekly schedules
            </p>
          </div>

          {weeklyPlans.length === 0 ? (
            <div className="bg-white rounded-2xl border border-border/80 p-12 text-center shadow-sm">
              <Calendar size={32} className="text-textMuted mx-auto mb-4" />
              <h5 className="font-bold text-textPrimary text-sm uppercase tracking-wider">No Weekly Templates</h5>
              <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-1">
                You haven't defined a weekly floor cleaning plan yet. Click "Roster Weekly Plan" above!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {weeklyPlans.map((plan) => (
                <div
                  key={plan.id}
                  className="bg-white rounded-2xl border border-border/80 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
                >
                  <div>
                    <div className="flex items-center justify-between pb-3.5 border-b border-border/60">
                      <div>
                        <h4 className="font-black text-textPrimary text-sm">
                          Floor {plan.floor} Cleaning Plan
                        </h4>
                        <span className="text-[9px] font-extrabold text-[#4F7CFF] uppercase tracking-widest block mt-0.5 leading-none">
                          {plan.days_of_week.split(",").length} times a week
                        </span>
                      </div>
                      <span className="text-xl">🏢</span>
                    </div>

                    <div className="py-3.5 space-y-2.5 font-bold text-textSecondary text-xs">
                      {/* Days of week chips */}
                      <div>
                        <p className="text-[8px] font-extrabold text-textMuted uppercase tracking-widest mb-1.5">Days Scheduled</p>
                        <div className="flex flex-wrap gap-1.5">
                          {plan.days_of_week.split(",").map((day: string) => (
                            <span
                              key={day}
                              className="px-2.5 py-1 bg-primary/8 text-primary rounded-lg text-[9px] font-extrabold uppercase tracking-wider"
                            >
                              {day.slice(0, 3)}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-border/50">
                        <div>
                          <p className="text-[8px] font-extrabold text-textMuted uppercase tracking-widest leading-none mb-1">Time Slot</p>
                          <p className="text-textSecondary font-semibold leading-none">{plan.time_slot}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-extrabold text-textMuted uppercase tracking-widest leading-none mb-1">Assigned Cleaner</p>
                          <p className="text-textSecondary font-semibold leading-none">{plan.staff_name || "Unassigned"}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div className="flex items-center justify-end gap-2.5 pt-3.5 border-t border-border/60">
                    <button
                      onClick={() => handleEditWeeklyPlan(plan)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-primary/8 hover:bg-primary/15 text-primary rounded-lg text-[9px] font-extrabold uppercase tracking-widest transition-colors outline-none"
                    >
                      <Edit2 size={11} className="stroke-[2.5]" />
                      Edit Plan
                    </button>
                    <button
                      onClick={() => handleDeleteWeeklyPlan(plan.id)}
                      className="flex items-center gap-1 px-3 py-1.5 bg-danger/8 hover:bg-danger/15 text-danger rounded-lg text-[9px] font-extrabold uppercase tracking-widest transition-colors outline-none"
                    >
                      <Trash2 size={11} className="stroke-[2.5]" />
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── SCHEDULE CLEANING TASK MODAL ── */}
      {isTaskModalOpen && (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
            <div onClick={() => setIsTaskModalOpen(false)} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
            <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6">
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-border/80">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-success/10 text-success rounded-lg flex items-center justify-center">
                    <Plus size={16} />
                  </div>
                  <div>
                    <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">
                      Schedule Cleaning Task
                    </h3>
                    <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                      Assign Housekeeping Duties
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsTaskModalOpen(false)}
                  className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleScheduleTask} className="space-y-4 pt-4 font-sans text-xs">
                {/* Target Type Selector */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                    Target Area
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setTargetType("room")}
                      className={`py-2.5 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-colors outline-none ${
                        targetType === "room"
                          ? "border-primary bg-primary/8 text-primary"
                          : "border-border bg-[#F8F9FC] text-textSecondary hover:border-primary/40"
                      }`}
                    >
                      Resident Room
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetType("common")}
                      className={`py-2.5 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-colors outline-none ${
                        targetType === "common"
                          ? "border-primary bg-primary/8 text-primary"
                          : "border-border bg-[#F8F9FC] text-textSecondary hover:border-primary/40"
                      }`}
                    >
                      Common Space
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Target Area Specifics */}
                  {targetType === "room" ? (
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Select Room
                      </label>
                      <select
                        value={roomId}
                        onChange={(e) => setRoomId(e.target.value)}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                      >
                        {rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            Room {r.room_number} ({r.room_type.toUpperCase()})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                        Common Space Area
                      </label>
                      <select
                        value={commonArea}
                        onChange={(e) => setCommonArea(e.target.value)}
                        className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                      >
                        {commonAreas.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Housekeeping Staff */}
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                      Assign Housekeeper
                    </label>
                    <select
                      value={assignedStaffId}
                      onChange={(e) => setAssignedStaffId(e.target.value)}
                      className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                    >
                      <option value="">-- Unassigned --</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.role_title})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {/* Scheduled Date */}
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                      Scheduled Date
                    </label>
                    <input
                      type="date"
                      required
                      value={scheduledDate}
                      onChange={(e) => setScheduledDate(e.target.value)}
                      className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                    />
                  </div>

                  {/* Time Slot */}
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                      Time Slot
                    </label>
                    <select
                      value={timeSlot}
                      onChange={(e) => setTimeSlot(e.target.value)}
                      className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                    >
                      {timeSlots.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Priority */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                    Task Priority
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {["low", "medium", "high"].map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`py-2.5 rounded-xl border text-[10px] font-bold uppercase tracking-wider transition-colors outline-none ${
                          priority === p
                            ? "border-transparent bg-primary text-white"
                            : "border-border bg-[#F8F9FC] text-textSecondary hover:border-primary/40"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Footer Controls */}
                <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
                  <button
                    type="button"
                    onClick={() => setIsTaskModalOpen(false)}
                    className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="bg-success hover:bg-success/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60"
                  >
                    {submitting ? "Scheduling..." : "Schedule Task"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Portal>
      )}

      {/* ── WEEKLY PLAN TEMPLATE MODAL ── */}
      {isWeeklyModalOpen && (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
            <div onClick={() => setIsWeeklyModalOpen(false)} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
            <div className="relative bg-white w-full max-w-md rounded-2xl border border-border shadow-2xl p-6">
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-border/80">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">
                      {weeklyPlanId ? "Edit Weekly Cleaning Plan" : "Roster Weekly Floor Plan"}
                    </h3>
                    <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                      Configure Floor Cleaning Frequencies
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsWeeklyModalOpen(false)}
                  className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleSaveWeeklyPlan} className="space-y-4 pt-4 font-sans text-xs">
                <div className="grid grid-cols-2 gap-3">
                  {/* Select Floor */}
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                      Select Floor
                    </label>
                    <select
                      value={weeklyFloor}
                      onChange={(e) => setWeeklyFloor(Number(e.target.value))}
                      className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                    >
                      <option value={0}>Floor 0 (Ground)</option>
                      <option value={1}>Floor 1</option>
                      <option value={2}>Floor 2</option>
                      <option value={3}>Floor 3</option>
                      <option value={4}>Floor 4</option>
                    </select>
                  </div>

                  {/* Housekeeper Staff */}
                  <div>
                    <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                      Assign Housekeeper
                    </label>
                    <select
                      value={weeklyStaffId}
                      onChange={(e) => setWeeklyStaffId(e.target.value)}
                      className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                    >
                      <option value="">-- Unassigned --</option>
                      {staff.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.role_title})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Time Slot */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                    Time Slot
                  </label>
                  <select
                    value={weeklyTimeSlot}
                    onChange={(e) => setWeeklyTimeSlot(e.target.value)}
                    className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                  >
                    {timeSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Day Selector Checklist */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                    Schedule Cleaning Days (Select All That Apply)
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {weekdays.map((day) => {
                      const isSelected = selectedDays.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleDay(day)}
                          className={`py-2 rounded-lg border text-[9px] font-extrabold uppercase tracking-wider transition-all outline-none ${
                            isSelected
                              ? "bg-primary text-white border-transparent shadow-sm"
                              : "bg-[#F8F9FC] border-border text-textSecondary hover:border-primary/40"
                          }`}
                        >
                          {day.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Helper context alert */}
                <div className="bg-[#EEF3FF] border border-[#4F7CFF]/15 text-textSecondary p-3 rounded-xl flex items-start gap-2">
                  <span className="text-base leading-none">ℹ️</span>
                  <p className="text-[9px] font-medium leading-relaxed">
                    By saving this weekly plan, the system will automatically roster floor cleaning events for the selected weekdays for the next 14 days and update Today's Cleaning Desk dynamically!
                  </p>
                </div>

                {/* Footer Controls */}
                <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
                  <button
                    type="button"
                    onClick={() => setIsWeeklyModalOpen(false)}
                    className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={weeklySubmitting}
                    className="bg-success hover:bg-success/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60"
                  >
                    {weeklySubmitting ? "Saving Plan..." : weeklyPlanId ? "Save Changes" : "Create Plan"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Portal>
      )}

      {/* ── RESCHEDULE TASK MODAL ── */}
      {rescheduleTaskId && (
        <Portal>
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 select-none">
            <div onClick={() => setRescheduleTaskId(null)} className="absolute inset-0 bg-black/40 backdrop-blur-md" />
            <div className="relative bg-white w-full max-w-sm rounded-2xl border border-border shadow-2xl p-6">
              {/* Header */}
              <div className="flex items-center justify-between pb-4 border-b border-border/80">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-primary/10 text-primary rounded-lg flex items-center justify-center">
                    <Calendar size={16} />
                  </div>
                  <div>
                    <h3 className="font-bold text-textPrimary text-base uppercase tracking-wider">
                      Reschedule Cleaning
                    </h3>
                    <p className="text-[10px] font-bold text-textMuted uppercase tracking-wider mt-0.5">
                      Pick New Date & Time Slot
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setRescheduleTaskId(null)}
                  className="p-1.5 hover:bg-hoverBg text-textSecondary rounded-xl transition-colors outline-none"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleReschedule} className="space-y-4 pt-4 font-sans text-xs">
                {/* Scheduled Date */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                    Select New Date
                  </label>
                  <input
                    type="date"
                    required
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors"
                  />
                </div>

                {/* Time Slot */}
                <div>
                  <label className="block text-[10px] font-bold text-textSecondary uppercase tracking-wider mb-1.5">
                    Select Time Slot
                  </label>
                  <select
                    value={rescheduleTimeSlot}
                    onChange={(e) => setRescheduleTimeSlot(e.target.value)}
                    className="w-full bg-[#F8F9FC] border border-border/80 px-3 py-2.5 rounded-xl text-textPrimary font-semibold outline-none focus:border-primary transition-colors cursor-pointer"
                  >
                    {timeSlots.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Footer Controls */}
                <div className="flex justify-end gap-2.5 pt-2 border-t border-border/60">
                  <button
                    type="button"
                    onClick={() => setRescheduleTaskId(null)}
                    className="px-4 py-2.5 border border-border hover:bg-hoverBg text-textSecondary rounded-xl font-bold uppercase tracking-wider transition-colors outline-none"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={rescheduleSubmitting}
                    className="bg-primary hover:bg-primary/90 text-white px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider transition-colors outline-none disabled:opacity-60"
                  >
                    {rescheduleSubmitting ? "Updating..." : "Reschedule Task"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}
