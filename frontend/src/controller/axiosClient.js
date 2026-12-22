import axios from "axios";

const baseURL = import.meta.env.VITE_API_BASE_URL || "";

const axiosInstance = axios.create({
  baseURL,
  timeout: 12000,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosInstance.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem("krikbuzz_token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Ignore storage access restrictions
    }
    return config;
  },
  (error) => Promise.reject(error)
);

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    if (status === 401 && !error?.config?.url?.includes("/api/auth/login")) {
      try {
        localStorage.removeItem("krikbuzz_token");
        localStorage.removeItem("krikbuzz_user");
        window.dispatchEvent(new CustomEvent("krikbuzz:unauthorized"));
      } catch {
        // Ignore
      }
    }
    return Promise.reject(error);
  }
);

export default axiosInstance;
