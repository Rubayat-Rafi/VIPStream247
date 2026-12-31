import { createContext, useContext, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import axiosPublic from "../hooks/useAxiosPublic";
import { useSiteSettings } from "../hooks/useSiteSettings";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const queryClient = useQueryClient();
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem("centgo_theme") || "dark";
  });
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() =>
    Boolean(localStorage.getItem("centgo_token"))
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const { brand, tagline, faviconUrl, themeColors, hasLoadedSettings } = useSiteSettings();

  useEffect(() => {
    if (!hasLoadedSettings) return;
    document.title = tagline ? `${brand} — ${tagline}` : brand;
  }, [brand, tagline, hasLoadedSettings]);

  useEffect(() => {
    if (!hasLoadedSettings) return;
    const href = faviconUrl || "/favicon.png";
    let link = document.querySelector('link[rel~="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    if (link.getAttribute("href") !== href) {
      link.setAttribute("href", href);
    }
  }, [faviconUrl, hasLoadedSettings]);

  useEffect(() => {
    if (!hasLoadedSettings) return;
    const root = document.documentElement;
    if (themeColors?.accentColor) {
      root.style.setProperty("--accent", themeColors.accentColor);
    }
    if (themeColors?.accentHoverColor) {
      root.style.setProperty("--accent-hover", themeColors.accentHoverColor);
    }
    if (theme === "dark") {
      if (themeColors?.darkBgPrimary) {
        root.style.setProperty("--bg-primary", themeColors.darkBgPrimary);
      }
      if (themeColors?.darkBgSurface) {
        root.style.setProperty("--bg-surface", themeColors.darkBgSurface);
      }
    } else {
      if (themeColors?.lightBgPrimary) {
        root.style.setProperty("--bg-primary", themeColors.lightBgPrimary);
      }
      if (themeColors?.lightBgSurface) {
        root.style.setProperty("--bg-surface", themeColors.lightBgSurface);
      }
    }
  }, [theme, themeColors, hasLoadedSettings]);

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
    let lastRefreshAt = 0;
    const refreshUser = (isInitial = false) => {
      const currentToken = localStorage.getItem("centgo_token");
      if (!currentToken) return;
      lastRefreshAt = Date.now();
      axiosPublic
        .get("/me", { headers: { Authorization: `Bearer ${currentToken}` } })
        .then((res) => {
          if (cancelled) return;
          if (res.data?.user) {
            const nextUser = res.data.user;
            setUser((prev) =>
              JSON.stringify(prev) === JSON.stringify(nextUser) ? prev : nextUser
            );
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
    const interval = setInterval(() => refreshUser(false), 60 * 1000);
    const onFocus = () => {
      if (Date.now() - lastRefreshAt >= 30 * 1000) {
        refreshUser(false);
      }
    };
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

  const clearAdminCaches = () => {
    queryClient.removeQueries({
      predicate: (q) => String(q.queryKey?.[0] || "").startsWith("admin-"),
    });
  };

  const clearAuth = () => {
    localStorage.removeItem("centgo_token");
    setUser(null);
    setAuthLoading(false);
    clearAdminCaches();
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
    clearAdminCaches();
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
