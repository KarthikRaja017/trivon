import { create } from "zustand";
import { persist } from "zustand/middleware";
import { User } from "../types";

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: () => boolean;
  setAuth: (user: User, accessToken: string, refreshToken: string) => void;
  clearAuth: () => void;
  updateUser: (user: User) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      
      isAuthenticated: () => {
        return !!get().accessToken;
      },
      
      setAuth: (user: User, accessToken: string, refreshToken: string) => {
        // Synchronise token as a secure cookie for Next.js edge-middleware compatibility
        if (typeof window !== "undefined") {
          document.cookie = `trivon_access_token=${accessToken}; path=/; max-age=2592000; SameSite=Lax;`;
        }
        set({ user, accessToken, refreshToken });
      },
      
      clearAuth: () => {
        // Clear middleware cookies
        if (typeof window !== "undefined") {
          document.cookie = "trivon_access_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT;";
        }
        set({ user: null, accessToken: null, refreshToken: null });
      },
      
      updateUser: (user: User) => {
        set({ user });
      },
    }),
    {
      name: "trivon_auth_storage", // Namespace for localStorage
    }
  )
);
