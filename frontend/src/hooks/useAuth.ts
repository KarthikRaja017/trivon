import { useMutation, useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import api from "../lib/axios";
import { useAuthStore } from "../store/authStore";
import { 
  AuthResponse, 
  ApiResponse, 
  User, 
  LoginCredentials, 
  RegisterPayload 
} from "../types";

export function useLogin() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  return useMutation<AuthResponse, Error, LoginCredentials>({
    mutationFn: async (credentials: LoginCredentials) => {
      const response = await api.post<ApiResponse<AuthResponse>>("/auth/login", credentials);
      return response.data.data;
    },
    onSuccess: (data: AuthResponse) => {
      // Set Zustand credentials and Edge cookies
      setAuth(data.user, data.access_token, data.refresh_token);
      if (data.user.role === "superadmin") {
        router.push("/superadmin");
      } else {
        router.push("/dashboard");
      }
    },
  });
}

export function useRegister() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  return useMutation<AuthResponse, Error, RegisterPayload>({
    mutationFn: async (registrationData: RegisterPayload) => {
      const response = await api.post<ApiResponse<AuthResponse>>("/auth/register", registrationData);
      return response.data.data;
    },
    onSuccess: (data: AuthResponse) => {
      // Auto login owner upon successful progressive registration
      setAuth(data.user, data.access_token, data.refresh_token);
      router.push("/dashboard");
    },
  });
}

export function useLogout() {
  const router = useRouter();
  const clearAuth = useAuthStore((state) => state.clearAuth);

  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await api.post("/auth/logout");
    },
    onSettled: () => {
      // Wipe Zustand state and cookies
      clearAuth();
      router.push("/login");
    },
  });
}

export interface MeData {
  user: User;
  pg_property: PGProperty | null;
}

export interface PGProperty {
  id: string;
  name: string;
  address: string;
  city: string;
  pincode: string;
  owner_id: string;
  total_rooms: number;
  total_beds: number;
  amenities: string[];
  is_active: boolean;
}

export function useMe() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated());
  
  return useQuery<MeData, Error>({
    queryKey: ["auth-me"],
    queryFn: async () => {
      const response = await api.get<ApiResponse<MeData>>("/auth/me");
      return response.data.data;
    },
    enabled: isAuthenticated,
    staleTime: 10 * 60 * 1000, // Keep cached values fresh for 10 minutes
  });
}

// Unified backward-compatible aggregated hook with strict typings
export function useAuth() {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated());
  const clearAuth = useAuthStore((state) => state.clearAuth);
  
  const loginMutation = useLogin();
  const registerMutation = useRegister();
  const logoutMutation = useLogout();
  const meQuery = useMe();

  return {
    user,
    accessToken,
    isAuthenticated: isAuthenticated,
    isLoading: loginMutation.isPending || registerMutation.isPending || meQuery.isFetching,
    
    // Auth operations
    login: loginMutation.mutate,
    loginAsync: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    loginError: loginMutation.error,
    
    register: registerMutation.mutate,
    registerAsync: registerMutation.mutateAsync,
    isRegistering: registerMutation.isPending,
    registerError: registerMutation.error,
    
    logout: () => logoutMutation.mutate(),
    isLoggingOut: logoutMutation.isPending,
    
    // Profile updates
    refreshUser: meQuery.refetch,
    isFetchingUser: meQuery.isFetching,
    pgProperty: meQuery.data?.pg_property || null,
    
    // Direct store actions
    clearAuth,
  };
}
