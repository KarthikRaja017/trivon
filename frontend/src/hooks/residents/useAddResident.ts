import { useState } from "react";
import { useResidentStore } from "../../store/residentStore";

import api from "../../lib/axios";

export function useAddResident() {
  const { addResident } = useResidentStore();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mutate = async (
    payload: any,
    options?: {
      onSuccess?: () => void;
      onError?: (err: Error) => void;
    }
  ) => {
    setIsPending(true);
    setError(null);
    try {
      // 1. Create the resident in backend
      const { documents_files, profile_photo_file, ...apiPayload } = payload;
      const res = await api.post("/residents", apiPayload);
      const residentId = res.data.data.profile.id;

      // 2. Add resident to Zustand (so UI updates immediately without refetch, using the real ID)
      addResident({ ...payload, profile: { ...payload, id: residentId }, user: res.data.data.user });
      
      // 3. Upload files (Catch errors silently so onboarding still succeeds)
      try {
        if (payload.profile_photo_file) {
          const formData = new FormData();
          formData.append("file", payload.profile_photo_file);
          await api.post(`/residents/${residentId}/photo`, formData);
        }

        if (payload.documents_files && payload.documents_files.length > 0) {
          for (const doc of payload.documents_files) {
            const formData = new FormData();
            formData.append("file", doc.file);
            formData.append("document_type", doc.type);
            await api.post(`/residents/${residentId}/documents`, formData);
          }
        }
      } catch (fileErr) {
        console.warn("Resident created, but some files failed to upload:", fileErr);
      }

      setIsPending(false);
      if (options?.onSuccess) {
        options.onSuccess();
      }
    } catch (err: any) {
      setIsPending(false);
      const errorObj = err instanceof Error ? err : new Error(err?.response?.data?.message || err.message || "Failed to onboard resident");
      setError(errorObj);
      if (options?.onError) {
        options.onError(errorObj);
      }
    }
  };

  return {
    mutate,
    isPending,
    error,
  };
}
