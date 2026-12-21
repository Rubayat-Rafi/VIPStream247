import { useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router";
import { useApp } from "../context/AppContext";

const axiosSecure = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
});

// Register the Authorization request interceptor at module level so initial
// React Query requests fired on mount never race ahead of useEffect.
axiosSecure.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("centgo_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export function useAxiosSecure() {
  const navigate = useNavigate();
  const { clearAuth } = useApp();

  useEffect(() => {
    const resInterceptor = axiosSecure.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error?.response?.status;
        if (status === 401) {
          clearAuth();
          navigate("/auth/login");
        }
        return Promise.reject(error);
      }
    );

    return () => {
      axiosSecure.interceptors.response.eject(resInterceptor);
    };
  }, [navigate, clearAuth]);

  return axiosSecure;
}

export default axiosSecure;
