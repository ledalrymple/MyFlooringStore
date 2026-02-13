import axios from "axios";

const envUrl = import.meta.env.VITE_API_URL?.trim();
const api = axios.create({
  baseURL: envUrl || window.location.origin,
  withCredentials: true,
  timeout: 15000,
});

const getAuthToken = () => {
  if (typeof localStorage === "undefined") return null;
  return localStorage.getItem("authToken") || localStorage.getItem("token") || null;
};

// Add auth header from localStorage if present
api.interceptors.request.use(
  (config) => {
    const token = getAuthToken();
    if (token) {
      config.headers = config.headers || {};
      if (!config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle 401 globally: dispatch event and redirect to login
api.interceptors.response.use(
  (res) => res,
  (error) => {
    const formatted = formatApiError(error);
    if (formatted.status === 401) {
      try {
        window.dispatchEvent(new CustomEvent('app-auth-expired', { detail: formatted }));
      } catch {}
      // If cookie-based auth might require redirect
      try {
        window.location.replace('/login');
      } catch {}
      return Promise.reject(formatted);
    }
    if (formatted.status >= 500 || formatted.isNetwork) {
      console.error("API error:", formatted, error);
    }
    try {
      window.dispatchEvent(new CustomEvent("app-global-error", { detail: formatted }));
    } catch {
      // ignore dispatch failures
    }
    return Promise.reject(formatted);
  }
);

export const formatApiError = (error) => {
  const status = error?.response?.status || 0;
  const data = error?.response?.data || {};
  const message =
    data?.error || data?.message || error?.message || (status === 0 ? "Network error" : "Unexpected error occurred");
  const code = data?.code || data?.errorCode || null;
  return {
    status,
    code,
    message,
    detail: data,
    isNetwork: status === 0,
  };
};

export default api;
