import { useState, useEffect } from "react";
import { useResidentStore } from "../../store/residentStore";
import api from "../../lib/axios";
import { Resident } from "../../types";

export function useResidentById(id: string) {
  const { residents, giveNotice, checkoutResident, updateResident } = useResidentStore();
  const [localResident, setLocalResident] = useState<Resident | undefined>(
    residents.find((r) => r.user.id === id || r.profile.id === id)
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchResident = () => {
    setIsLoading(true);
    // Find the profile ID if they passed the user ID
    let profileId = id;
    const existing = residents.find((r) => r.user.id === id || r.profile.id === id);
    if (existing) {
      profileId = existing.profile.id;
    }

    api.get(`/residents/${profileId}`)
      .then((res) => {
        if (res.data?.data) {
          setLocalResident(res.data.data);
          updateResident(profileId, res.data.data);
        }
      })
      .catch((err) => {
        console.error("Failed to fetch resident details", err);
        setError(err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  };

  useEffect(() => {
    if (id) {
      fetchResident();
    }
  }, [id]);

  return {
    data: localResident || residents.find((r) => r.user.id === id || r.profile.id === id),
    isLoading,
    error,
    refetch: fetchResident,
    giveNotice: (noticeDate: string) => giveNotice(id, noticeDate),
    checkout: () => checkoutResident(id),
  };
}
