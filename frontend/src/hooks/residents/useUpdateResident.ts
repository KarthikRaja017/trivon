import { useState } from "react";
import { useResidentStore } from "../../store/residentStore";
import api from "../../lib/axios";

export function useUpdateResident() {
  const { updateResident } = useResidentStore();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mutate = async (
    args: { id: string; payload: any },
    options?: {
      onSuccess?: () => void;
      onError?: (err: Error) => void;
    }
  ) => {
    setIsPending(true);
    setError(null);
    try {
      // Send to backend
      await api.put(`/residents/${args.id}`, args.payload);

      // Update frontend state
      updateResident(args.id, args.payload);
      setIsPending(false);
      if (options?.onSuccess) {
        options.onSuccess();
      }
    } catch (err: any) {
      setIsPending(false);
      const errorObj = err instanceof Error ? err : new Error(err.message || "Failed to update resident details");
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
