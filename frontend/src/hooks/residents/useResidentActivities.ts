import { useState, useEffect } from "react";
import api from "../../lib/axios";

export interface ActivityEvent {
  id: string;
  type: "onboard" | "payment" | "meal" | "notice" | "document" | "room_shift" | string;
  title: string;
  description: string;
  date: string;
}

export function useResidentActivities(residentId: string) {
  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchActivities = async () => {
    if (!residentId) return;
    setIsLoading(true);
    try {
      const res = await api.get(`/residents/${residentId}/activities`);
      if (res.data?.data) {
        setActivities(res.data.data);
      } else if (Array.isArray(res.data)) {
        setActivities(res.data);
      }
      setError(null);
    } catch (err: any) {
      console.error("Failed to fetch resident activities", err);
      setError(err instanceof Error ? err : new Error(err.message || "Failed to load activities"));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchActivities();
  }, [residentId]);

  return {
    activities,
    isLoading,
    error,
    refetch: fetchActivities,
  };
}
