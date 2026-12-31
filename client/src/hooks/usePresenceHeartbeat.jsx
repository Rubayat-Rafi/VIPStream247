import { useEffect } from "react";
import { useLocation } from "react-router";
import { useApp } from "../context/AppContext";
import { useAxiosPublic } from "./useAxiosPublic";

const CLIENT_KEY = "vipstream_client_id";
const TAB_ID = `t_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
let hasPingedInThisTab = false;

export function getVisitorId() {
  return TAB_ID;
}

export function getClientId() {
  try {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) {
      id = `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(CLIENT_KEY, id);
    }
    return id;
  } catch {
    return getVisitorId();
  }
}

export function sendPresenceLeave(baseURL) {
  if (!hasPingedInThisTab) return;
  hasPingedInThisTab = false;
  try {
    const base = String(baseURL || "/api").replace(/\/+$/, "");
    fetch(`${base}/presence/leave`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitorId: TAB_ID }),
    }).catch(() => {});
  } catch {
    // ignore network errors
  }
}

export function usePresenceHeartbeat({
  matchSlug = "",
  matchTitle = "",
  isWatching = false,
  enabled = true,
} = {}) {
  const location = useLocation();
  const axiosPublic = useAxiosPublic();
  const { user } = useApp();

  useEffect(() => {
    if (!enabled) return undefined;
    const path = location.pathname;
    if (path.startsWith("/dashboard")) return undefined;

    const sendPing = () => {
      hasPingedInThisTab = true;
      const token = localStorage.getItem("centgo_token");
      axiosPublic
        .post(
          "/presence/ping",
          {
            visitorId: getVisitorId(),
            clientId: getClientId(),
            path,
            matchSlug,
            matchTitle,
            isWatching,
          },
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        )
        .catch(() => {});
    };

    const onPageHide = () => {
      sendPresenceLeave(axiosPublic.defaults.baseURL);
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        sendPing();
      }
    };

    sendPing();
    const timer = setInterval(sendPing, 20000);
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [
    axiosPublic,
    location.pathname,
    matchSlug,
    matchTitle,
    isWatching,
    enabled,
    user?.id,
    user?.hasPass,
    user?.role,
  ]);
}
