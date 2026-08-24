import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuth } from '../store/auth';

/**
 * Axios instance. Base URL is relative ("/api/...") — Vite proxies it to the
 * gateway in dev, so the browser stays same-origin (no CORS). The access token
 * is attached from the auth store on every request.
 *
 * Access tokens are short-lived (~15 min): on a 401 we exchange the refresh
 * token for a new access token (single-flight, so parallel 401s share one
 * refresh) and retry the original request once. Only if refresh itself fails
 * does the session end.
 */
export const api = axios.create({ timeout: 20_000 });

api.interceptors.request.use((config) => {
  const token = useAuth.getState().session?.accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshInFlight: Promise<string | null> | null = null;

function refreshAccessToken(): Promise<string | null> {
  refreshInFlight ??= (async () => {
    try {
      const session = useAuth.getState().session;
      if (!session?.refreshToken) return null;
      // Bare axios: must not run through this instance's interceptors.
      const res = await axios.post<{ accessToken: string }>('/api/auth/refresh', {
        refreshToken: session.refreshToken,
      });
      const current = useAuth.getState().session;
      if (!current) return null; // logged out while refreshing
      useAuth.getState().setSession({ ...current, accessToken: res.data.accessToken });
      return res.data.accessToken;
    } catch {
      return null;
    } finally {
      // Let the next expiry trigger a fresh single-flight refresh.
      setTimeout(() => {
        refreshInFlight = null;
      }, 0);
    }
  })();
  return refreshInFlight;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    if (error.response?.status === 401 && original && !original._retried && !original.url?.startsWith('/api/auth/')) {
      original._retried = true;
      const token = await refreshAccessToken();
      if (token) {
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      }
      // Refresh failed — drop the session so the UI returns to login.
      useAuth.getState().logout();
    }
    return Promise.reject(error);
  },
);
