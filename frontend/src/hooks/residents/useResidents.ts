import { useEffect, useState } from "react";
import { useResidentStore } from "../../store/residentStore";
import { ResidentFilters, ResidentStats } from "../../types";
import api from "../../lib/axios";

export function useResidents(filters?: Partial<ResidentFilters>) {
  const { residents, rooms, setResidents } = useResidentStore();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [stats, setStats] = useState<ResidentStats>({
    total_residents: 0,
    active: 0,
    checked_out: 0,
    notice_period: 0,
    occupancy_rate: 0,
    new_this_month: 0,
    avg_stay_duration: 8.5,
    purpose_breakdown: { working: 0, student: 0, other: 0 },
    pending_rents: 0,
    overdue_reminders: 0,
  });

  const fetchResidentsAndStats = async () => {
    setIsLoading(true);
    try {
      const [res, statsRes] = await Promise.all([
        api.get("/residents"),
        api.get("/residents/stats")
      ]);
      if (res.data && res.data.data) {
        setResidents(res.data.data);
      }
      if (statsRes.data && statsRes.data.data) {
        setStats(statsRes.data.data);
      }
    } catch (err: any) {
      console.error("Failed to fetch residents and stats", err);
      setError(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchResidentsAndStats();
  }, [setResidents]);

  // Filtering
  let data = [...residents];

  if (filters) {
    if (filters.search) {
      const q = filters.search.toLowerCase();
      data = data.filter(
        (res) =>
          res.user.name.toLowerCase().includes(q) ||
          res.user.phone.includes(q) ||
          res.room.room_number.toLowerCase().includes(q)
      );
    }

    if (filters.status && filters.status !== "all") {
      if (filters.status === "all_active") {
        data = data.filter((res) => res.profile.status !== "checked_out");
      } else {
        data = data.filter((res) => res.profile.status === filters.status);
      }
    }

    if (filters.floor && filters.floor !== "all") {
      data = data.filter((res) => res.room.floor.toString() === filters.floor);
    }

    if (filters.purpose_of_stay && filters.purpose_of_stay !== "all") {
      data = data.filter((res) => {
        const p = res.profile.purpose_of_stay.toLowerCase();
        const filterVal = filters.purpose_of_stay?.toLowerCase() || "";
        return p.includes(filterVal);
      });
    }

    // Sorting
    if (filters.sort_by) {
      data.sort((a, b) => {
        let valA: any = "";
        let valB: any = "";

        if (filters.sort_by === "name") {
          valA = a.user.name.toLowerCase();
          valB = b.user.name.toLowerCase();
        } else if (filters.sort_by === "room_number") {
          valA = parseInt(a.room.room_number) || 0;
          valB = parseInt(b.room.room_number) || 0;
        } else if (filters.sort_by === "check_in_date") {
          valA = new Date(a.profile.check_in_date).getTime();
          valB = new Date(b.profile.check_in_date).getTime();
        } else if (filters.sort_by === "monthly_rent") {
          valA = a.profile.monthly_rent;
          valB = b.profile.monthly_rent;
        }

        if (valA < valB) return filters.sort_order === "asc" ? -1 : 1;
        if (valA > valB) return filters.sort_order === "asc" ? 1 : -1;
        return 0;
      });
    }
  }

  return {
    data,
    stats,
    isLoading,
    error,
    refetch: fetchResidentsAndStats,
  };
}
