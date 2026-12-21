import { createContext, useContext, useEffect, useState } from "react";
import axiosPublic from "../hooks/useAxiosPublic";
import { useSiteSettings } from "../hooks/useSiteSettings";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("centgo_theme") || "dark";
  });
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() =>
    Boolean(localStorage.getItem("centgo_token"))
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const { brand, tagline } = useSiteSettings();

  useEffect(() => {
    document.title = tagline ? `${brand} — ${tagline}` : brand;
  }, [brand, tagline]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem("centgo_theme", theme);
  }, [theme]);

  useEffect(() => {
    const token = localStorage.getItem("centgo_token");
    if (!token) return undefined;

    let cancelled = false;
    const refreshUser = (isInitial = false) => {
      const currentToken = localStorage.getItem("centgo_token");
      if (!currentToken) return;
      axiosPublic
        .get("/me", { headers: { Authorization: `Bearer ${currentToken}` } })
        .then((res) => {
          if (cancelled) return;
          if (res.data?.user) {
            setUser(res.data.user);
          } else {
            localStorage.removeItem("centgo_token");
            setUser(null);
          }
        })
        .catch((err) => {
          if (cancelled) return;
          const status = err?.response?.status;
          if (status === 401 || status === 403) {
            localStorage.removeItem("centgo_token");
            setUser(null);
          }
        })
        .finally(() => {
          if (!cancelled && isInitial) setAuthLoading(false);
        });
    };

    if (authLoading) {
      refreshUser(true);
    }
    const interval = setInterval(() => refreshUser(false), 15000);
    const onFocus = () => refreshUser(false);
    window.addEventListener("focus", onFocus);

    return () => {
      cancelled = true;
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [user?.id, authLoading]);

  const toggleTheme = () => setTheme((prev) => (prev === "dark" ? "light" : "dark"));

  const loginSuccess = (token, userData) => {
    localStorage.setItem("centgo_token", token);
    setUser(userData);
    setAuthLoading(false);
  };

  const updateUser = (userData) => {
    setUser(userData);
  };

  const clearAuth = () => {
    localStorage.removeItem("centgo_token");
    setUser(null);
    setAuthLoading(false);
  };

  const logout = async () => {
    const token = localStorage.getItem("centgo_token");
    if (token) {
      await axiosPublic
        .post("/auth/logout", {}, { headers: { Authorization: `Bearer ${token}` } })
        .catch(() => {});
    }
    localStorage.removeItem("centgo_token");
    setUser(null);
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        toggleTheme,
        user,
        authLoading,
        loginSuccess,
        updateUser,
        clearAuth,
        logout,
        searchOpen,
        setSearchOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
