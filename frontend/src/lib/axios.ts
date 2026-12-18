import axios from "axios";
import { getViewAs } from "./viewAs";

/**
 * Central API client. Base URL from NEXT_PUBLIC_API_URL
 * (default local Flask backend on port 5001, /api prefix).
 * Access token is read from the persisted auth store; on 401 we try
 * one refresh via /auth/refresh before giving up.
 */
const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:5001/api",
  headers: { "Content-Type": "application/json" },
});

function readAuth(): { accessToken?: string; refreshToken?: string; user?: { role?: string } } {
  try {
    const raw = localStorage.getItem("trivon_auth_storage");
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed?.state ?? {};
  } catch {
    return {};
  }
}

api.interceptors.request.use((config) => {
  const { accessToken, user } = readAuth();
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  // Superadmin support mode: scope owner endpoints to the selected
  // owner. Only for a superadmin session (a stale selection must never
  // leak into an owner login on the same browser) and never on
  // /superadmin/* endpoints, which must stay platform-wide.
  const viewAs = user?.role === "superadmin" ? getViewAs() : null;
  const url = config.url || "";
  if (viewAs && !url.includes("/superadmin/")) {
    config.headers["X-View-As-Owner"] = viewAs.id;
  }
  return config;
});

let refreshing: Promise<string | null> | null = null;

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && original && !original._retried) {
      original._retried = true;
      const { refreshToken } = readAuth();
      if (refreshToken) {
        refreshing ??= axios
          .post(`${api.defaults.baseURL}/auth/refresh`, {}, {
            headers: { Authorization: `Bearer ${refreshToken}` },
          })
          .then((r) => r.data?.data?.access_token ?? r.data?.access_token ?? null)
          .catch(() => null)
          .finally(() => { refreshing = null; });
        const token = await refreshing;
        if (token) {
          try {
            const raw = localStorage.getItem("trivon_auth_storage");
            if (raw) {
              const parsed = JSON.parse(raw);
              parsed.state.accessToken = token;
              localStorage.setItem("trivon_auth_storage", JSON.stringify(parsed));
            }
            document.cookie = `trivon_access_token=${token}; path=/; max-age=2592000; SameSite=Lax;`;
          } catch { /* ignore */ }
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
