import { useState, useEffect } from "react";
import { MaintenanceStats } from "../../types/maintenance";
import api from "../../lib/axios";

export function useMaintenanceStats() {
  const [stats, setStats] = useState<MaintenanceStats>({
    open_count: 0,
    in_progress_count: 0,
    resolved_this_month: 0,
    avg_resolution_hours: 0,
    overdue_count: 0,
    by_category: {},
    by_priority: {},
    avg_resident_rating: 4.2
  });
  const [loading, setLoading] = useState(false);

  const fetchStats = async () => {
    setLoading(true);
    try {
      const res = await api.get("/maintenance/stats");
      if (res.data?.data) {
        setStats(res.data.data);
      }
    } catch (err) {
      console.error("Failed to fetch maintenance stats:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  return {
    stats,
    loading,
    refetch: fetchStats
  };
}
