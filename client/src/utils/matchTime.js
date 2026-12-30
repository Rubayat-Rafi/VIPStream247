export const LIVE_WINDOW_MS = 4 * 60 * 60 * 1000;

export function parseMatchTimestamp(ev) {
  if (ev?.strTimestamp) {
    const raw = String(ev.strTimestamp).trim().replace(" ", "T");
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    const ms = new Date(hasTz ? raw : `${raw}Z`).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  if (ev?.dateEvent) {
    const t = String(ev.strTime || "20:00:00").trim();
    const normT = t.length === 5 ? `${t}:00` : t;
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normT);
    const ms = new Date(`${String(ev.dateEvent).trim()}T${hasTz ? normT : `${normT}Z`}`).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  return NaN;
}

export const DEFAULT_MATCH_DURATION_HOURS = 3;

export function getMatchDurationMs(ev, defaultHours = DEFAULT_MATCH_DURATION_HOURS) {
  const override = Number(ev?.durationHours);
  const fallback = Number(defaultHours);
  const hours =
    Number.isFinite(override) && override > 0
      ? override
      : Number.isFinite(fallback) && fallback > 0
      ? fallback
      : DEFAULT_MATCH_DURATION_HOURS;
  return hours * 60 * 60 * 1000;
}

export function isMatchLive(
  ev,
  nowMs = Date.now(),
  defaultHours = DEFAULT_MATCH_DURATION_HOURS
) {
  const start = parseMatchTimestamp(ev);
  return (
    Number.isFinite(start) &&
    nowMs >= start &&
    nowMs <= start + getMatchDurationMs(ev, defaultHours)
  );
}

export function isMatchFinished(
  ev,
  nowMs = Date.now(),
  defaultHours = DEFAULT_MATCH_DURATION_HOURS
) {
  const start = parseMatchTimestamp(ev);
  return (
    Number.isFinite(start) &&
    nowMs > start + getMatchDurationMs(ev, defaultHours)
  );
}

export function formatCountdown(ev, nowMs = Date.now()) {
  const start = parseMatchTimestamp(ev);
  if (!Number.isFinite(start)) return null;
  const diff = start - nowMs;
  if (diff <= 0) return null;

  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (days > 0) return `${days}d ${hours}h ${mins}m ${secs}s`;
  if (hours > 0) return `${hours}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function getLocalTzAbbr(date) {
  try {
    return (
      new Intl.DateTimeFormat("en-US", { timeZoneName: "short" })
        .formatToParts(date)
        .find((p) => p.type === "timeZoneName")?.value || ""
    );
  } catch {
    return "";
  }
}

export function formatLocalGroupHeader(ev) {
  const ms = parseMatchTimestamp(ev);
  if (Number.isFinite(ms)) {
    const d = new Date(ms);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const tz = getLocalTzAbbr(d);
    const monthDay = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    return `${hh}:${mm}${tz ? ` ${tz}` : ""} - ${monthDay}`;
  }
  const shortTime = String(ev?.strTime || "20:00").slice(0, 5);
  return `${shortTime} - ${ev?.dateEvent || ""}`;
}

export function formatLocalMatchDate(ev) {
  const ms = parseMatchTimestamp(ev);
  if (Number.isFinite(ms)) {
    const d = new Date(ms);
    const datePart = d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const tz = getLocalTzAbbr(d);
    return `${datePart} at ${hh}:${mm}${tz ? ` ${tz}` : ""}`;
  }
  const timePart = String(ev?.strTime || "20:00").slice(0, 5);
  return `${ev?.dateEvent || ""} at ${timePart}`;
}
