import { useEffect } from "react";
import { useLocation } from "react-router";
import { useAxiosPublic } from "./useAxiosPublic";

const VISITOR_KEY = "vipstream_visitor_id";

function getVisitorId() {
  try {
    let id = sessionStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return `v_${Math.random().toString(36).slice(2, 10)}`;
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

  useEffect(() => {
    if (!enabled) return undefined;
    const path = location.pathname;
    if (path.startsWith("/dashboard")) return undefined;

    const sendPing = () => {
      const token = localStorage.getItem("centgo_token");
      axiosPublic
        .post(
          "/presence/ping",
          {
            visitorId: getVisitorId(),
            path,
            matchSlug,
            matchTitle,
            isWatching,
          },
          { headers: token ? { Authorization: `Bearer ${token}` } : {} }
        )
        .catch(() => {});
    };

    sendPing();
    const timer = setInterval(sendPing, 20000);
    return () => clearInterval(timer);
  }, [axiosPublic, location.pathname, matchSlug, matchTitle, isWatching, enabled]);
}
