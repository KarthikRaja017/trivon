import axios from "axios";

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

function readAuth(): { accessToken?: string; refreshToken?: string } {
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
  const { accessToken } = readAuth();
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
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
