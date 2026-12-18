import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import api from "../lib/axios";
import { usePGStore } from "../store/pgStore";
import { useAuthStore } from "../store/authStore";
import { PGProperty, ApiResponse } from "../types";

export function usePG() {
  const queryClient = useQueryClient();
  const setPG = usePGStore((state) => state.setPG);
  const clearPG = usePGStore((state) => state.clearPG);
  const currentPG = usePGStore((state) => state.currentPG);
  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);

  // 1. Fetch all properties owned by owner
  const propertiesQuery = useQuery<PGProperty[], Error>({
    queryKey: ["portfolio-properties"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<PGProperty[]>>("/portfolio");
      return response.data.data;
    },
    enabled: !!user && user.role === "owner",
    retry: 1,
  });

  // Auto-select a property after login so owners never land on an empty shell:
  // prefer the PG already associated with the account, else the first owned PG.
  useEffect(() => {
    const props = propertiesQuery.data;
    if (!props?.length || currentPG) return;
    const preferred = props.find((p) => p.id === user?.pg_id) ?? props[0];
    if (preferred) setPG(preferred);
  }, [propertiesQuery.data, currentPG, user?.pg_id, setPG]);

  // 2. Create a new PG property
  const createPropertyMutation = useMutation<PGProperty, Error, Partial<PGProperty>>({
    mutationFn: async (newProperty) => {
      const response = await api.post<ApiResponse<PGProperty>>("/portfolio", newProperty);
      return response.data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["portfolio-properties"] });
      queryClient.invalidateQueries({ queryKey: ["auth-me"] });
      // If user had no pg_id, backend automatically associated it. Update frontend!
      const currentUser = useAuthStore.getState().user;
      if (currentUser && !currentUser.pg_id) {
        updateUser({ ...currentUser, pg_id: data.id });
        setPG(data);
      }
    },
  });

  // 3. Select a PG property (updates database active pg_id and Zustand state)
  const selectPropertyMutation = useMutation<
    { user: any; pg_property: PGProperty },
    Error,
    string
  >({
    mutationFn: async (pgId) => {
      const response = await api.post<ApiResponse<{ user: any; pg_property: PGProperty }>>(
        "/portfolio/select",
        { pg_id: pgId }
      );
      return response.data.data;
    },
    onSuccess: (data) => {
      // Invalidate all queries since active PG changed
      queryClient.invalidateQueries();
      
      // Update local storage and stores
      setPG(data.pg_property);
      const currentUser = useAuthStore.getState().user;
      if (currentUser) {
        updateUser({ ...currentUser, pg_id: data.pg_property.id });
      }
    },
  });

  // 4. Deselect active PG property
  const deselectPropertyMutation = useMutation<void, Error, void>({
    mutationFn: async () => {
      await api.post("/portfolio/deselect");
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
      clearPG();
      const currentUser = useAuthStore.getState().user;
      if (currentUser) {
        updateUser({ ...currentUser, pg_id: null });
      }
    },
  });

  // 5. Delete PG property
  const deletePropertyMutation = useMutation<void, Error, string>({
    mutationFn: async (pgId) => {
      await api.delete(`/portfolio/${pgId}`);
    },
    onSuccess: (_, pgId) => {
      queryClient.invalidateQueries({ queryKey: ["portfolio-properties"] });
      const currentUser = useAuthStore.getState().user;
      if (currentUser && currentUser.pg_id === pgId) {
        updateUser({ ...currentUser, pg_id: null });
        clearPG();
      }
    },
  });

  // 6. Update PG property
  const updatePropertyMutation = useMutation<PGProperty, Error, { id: string; data: Partial<PGProperty> }>({
    mutationFn: async ({ id, data }) => {
      const response = await api.put<ApiResponse<PGProperty>>(`/portfolio/${id}`, data);
      return response.data.data;
    },
    onSuccess: (updatedPg) => {
      queryClient.invalidateQueries({ queryKey: ["portfolio-properties"] });
      const current = usePGStore.getState().currentPG;
      if (current && current.id === updatedPg.id) {
        setPG(updatedPg);
      }
    },
  });

  return {
    properties: propertiesQuery.data || [],
    isLoading: propertiesQuery.isPending,
    isError: propertiesQuery.isError,
    error: propertiesQuery.error,
    refetch: propertiesQuery.refetch,

    currentPG,
    createProperty: createPropertyMutation.mutateAsync,
    isCreating: createPropertyMutation.isPending,
    createError: createPropertyMutation.error,

    selectProperty: selectPropertyMutation.mutateAsync,
    isSelecting: selectPropertyMutation.isPending,

    deselectProperty: deselectPropertyMutation.mutateAsync,
    isDeselecting: deselectPropertyMutation.isPending,

    deleteProperty: deletePropertyMutation.mutateAsync,
    isDeleting: deletePropertyMutation.isPending,

    updateProperty: updatePropertyMutation.mutateAsync,
    isUpdating: updatePropertyMutation.isPending,
  };
}
