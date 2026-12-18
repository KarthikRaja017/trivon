import { useState } from "react";
import { useResidentStore } from "../../store/residentStore";

export function useDeleteResident() {
  const { deleteResident } = useResidentStore();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mutate = (
    id: string,
    options?: {
      onSuccess?: () => void;
      onError?: (err: Error) => void;
    }
  ) => {
    setIsPending(true);
    setError(null);
    try {
      deleteResident(id);
      setIsPending(false);
      if (options?.onSuccess) {
        options.onSuccess();
      }
    } catch (err: any) {
      setIsPending(false);
      const errorObj = err instanceof Error ? err : new Error(err.message || "Failed to delete resident");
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
