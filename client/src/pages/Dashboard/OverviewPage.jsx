import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { useSiteSettings } from "../../hooks/useSiteSettings";

const TYPE_META = {
  visit: { label: "Visit", cls: "bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300" },
  watching: { label: "Watching", cls: "bg-[var(--accent)]/15 text-[var(--accent)]" },
  register: { label: "Signup", cls: "bg-blue-500/15 text-blue-400" },
  plan_click: { label: "Plan Click", cls: "bg-amber-500/15 text-amber-400" },
  subscribed: { label: "Subscribed", cls: "bg-[var(--accent)]/20 text-[var(--accent)]" },
  missing_server: {
    label: "Warning",
    cls: "bg-amber-500/25 text-amber-600 dark:text-amber-300 border border-amber-500/40",
  },
};

function formatTimeAgo(dateVal, nowMs) {
  const diffSec = Math.max(0, Math.floor((nowMs - new Date(dateVal).getTime()) / 1000));
  if (diffSec < 15) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function SignupsChart({ data = [] }) {
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.signups || 0, d.subscribed || 0))
  );
  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            7-Day Signups &amp; Subscribers
          </h2>
          <p className="text-[11px] text-slate-400">New accounts registered over the past week</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-blue-500/80" /> Signups
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" /> Subscribed
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 items-end h-40 pt-4">
        {data.map((day) => {
          const signupPct = Math.round((day.signups / maxVal) * 100);
          const subPct = Math.round((day.subscribed / maxVal) * 100);
          return (
            <div key={day.date} className="flex flex-col items-center gap-1.5 h-full">
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 h-4">
                {day.signups > 0 || day.subscribed > 0
                  ? day.subscribed > 0
                    ? `${day.signups}/${day.subscribed}`
                    : day.signups
                  : ""}
              </div>
              <div className="flex items-end justify-center gap-1 w-full flex-1">
                <div
                  title={`${day.label}: ${day.signups} signups`}
                  style={{ height: `${day.signups > 0 ? Math.max(8, signupPct) : 3}%` }}
                  className="w-3 sm:w-4 rounded-t-md bg-blue-500/80 transition-all"
                />
                <div
                  title={`${day.label}: ${day.subscribed} subscribed`}
                  style={{ height: `${day.subscribed > 0 ? Math.max(8, subPct) : 3}%` }}
                  className="w-3 sm:w-4 rounded-t-md bg-[var(--accent)] transition-all"
                />
              </div>
              <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                {day.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function BreakdownCard({ breakdown }) {
  const total = Math.max(1, breakdown.total || 0);
  const segments = [
    { label: "Active Pass", count: breakdown.active || 0, color: "var(--accent)", dot: "bg-[var(--accent)]" },
    { label: "Free Users", count: breakdown.free || 0, color: "#3b82f6", dot: "bg-blue-500" },
    { label: "Expired", count: breakdown.expired || 0, color: "#f59e0b", dot: "bg-amber-500" },
    { label: "Suspended", count: breakdown.suspended || 0, color: "#ef4444", dot: "bg-red-500" },
  ];

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokes = segments.reduce((acc, seg) => {
    const prevOffset = acc.length > 0 ? acc[acc.length - 1].nextOffset : 0;
    const len = (seg.count / total) * circumference;
    acc.push({ ...seg, len, offset: prevOffset, nextOffset: prevOffset + len });
    return acc;
  }, []);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-5">
      <div>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Users Breakdown
        </h2>
        <p className="text-[11px] text-slate-400">Subscription status</p>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="relative h-28 w-28 shrink-0">
          <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth="12"
              className="text-slate-200 dark:text-white/10"
            />
            {breakdown.total > 0 &&
              strokes.map((seg) =>
                seg.count > 0 ? (
                  <circle
                    key={seg.label}
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="12"
                    strokeDasharray={`${seg.len} ${circumference}`}
                    strokeDashoffset={-seg.offset}
                  />
                ) : null
              )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-extrabold text-slate-900 dark:text-white leading-none">
              {breakdown.total || 0}
            </span>
            <span className="text-[10px] text-slate-400">Users</span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-1.5 text-xs">
          {segments.map((seg) => {
            const pct = breakdown.total > 0 ? Math.round((seg.count / breakdown.total) * 100) : 0;
            return (
              <div key={seg.label} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  <span className={`h-2.5 w-2.5 rounded-full ${seg.dot}`} />
                  {seg.label}
                </span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {seg.count} <span className="text-[10px] font-normal text-slate-400">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PublishedMatchesCard({ matchesBySport = [], matchesSummary = {}, className = "" }) {
  const maxSportCount = Math.max(1, ...matchesBySport.map((m) => m.count));

  return (
    <div
      className={`rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4 ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Published Matches by Sport
          </h2>
          <p className="text-[11px] text-slate-400">
            {matchesSummary.published || 0} published · {matchesSummary.withServers || 0} with servers
          </p>
        </div>
        <Link
          to="/dashboard/matches"
          className="text-[11px] font-semibold text-[var(--accent)] hover:underline shrink-0"
        >
          Manage →
        </Link>
      </div>

      {matchesBySport.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400">
          No published matches yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {matchesBySport.map((item) => (
            <div key={item.sport} className="flex items-center gap-2.5 text-xs">
              <span className="w-28 truncate capitalize text-slate-600 dark:text-slate-300">
                {item.sport.replace(/-/g, " ")}
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                <div
                  style={{ width: `${Math.max(8, Math.round((item.count / maxSportCount) * 100))}%` }}
                  className="h-full rounded-full bg-[var(--accent)]"
                />
              </div>
              <span className="w-7 text-right font-bold text-slate-900 dark:text-white tabular-nums">
                {item.count}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const OverviewPage = () => {
  const axiosSecure = useAxiosSecure();
  const { brand } = useSiteSettings();
  const [visitorTab, setVisitorTab] = useState("all");
  const [visitorSearch, setVisitorSearch] = useState("");
  const [activitySearch, setActivitySearch] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(id);
  }, []);

  const {
    data: liveOverview,
    isLoading: isLoadingOverview,
    dataUpdatedAt: overviewUpdatedAt,
  } = useQuery({
    queryKey: ["admin-live-overview"],
    queryFn: async () => (await axiosSecure.get("/admin/live-overview")).data,
    refetchInterval: 10000,
    refetchIntervalInBackground: false,
  });

  const { data: notifData = { unreadCount: 0, notifications: [] }, isLoading: isLoadingNotifs } = useQuery({
    queryKey: ["admin-notifications"],
    queryFn: async () => (await axiosSecure.get("/admin/notifications")).data,
    refetchInterval: 15000,
    refetchIntervalInBackground: false,
  });

  const presence = liveOverview?.presence || {
    onlineCount: 0,
    watchingCount: 0,
    subscribedOnlineCount: 0,
    serverTime: 0,
    visitors: [],
  };
  const clockOffsetMs =
    presence.serverTime && overviewUpdatedAt ? presence.serverTime - overviewUpdatedAt : 0;
  const serverNowMs = now + clockOffsetMs;
  const analytics = liveOverview?.analytics || {
    dailySignups: [],
    revenueTotal: 0,
    totalSubscriptions: 0,
    userBreakdown: { active: 0, expired: 0, free: 0, suspended: 0, total: 0 },
    matchesSummary: { total: 0, published: 0, withServers: 0 },
    matchesBySport: [],
  };

  const formatMoney = (val) =>
    `$${Number(val || 0).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleJumpToActive = () => {
    setVisitorTab("watching");
    document.getElementById("live-users-section")?.scrollIntoView({ behavior: "smooth" });
  };

  const baseVisitors =
    visitorTab === "watching"
      ? presence.visitors.filter((v) => v.isWatching)
      : presence.visitors;

  const vq = visitorSearch.trim().toLowerCase();
  const visibleVisitors = vq
    ? baseVisitors.filter((v) =>
        [v.name, v.email, v.plan, v.path, v.matchTitle, v.matchSlug]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(vq))
      )
    : baseVisitors;

  const aq = activitySearch.trim().toLowerCase();
  const recentNotifications = (notifData.notifications || [])
    .filter(
      (n) =>
        !aq ||
        [n.type, n.title, n.message]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(aq))
    )
    .slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Overview</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real-time visitors, live watchers, analytics &amp; activity for {brand}.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-3.5 py-1.5 text-xs font-bold text-[var(--accent)]">
          <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
          Live auto-refresh (10s)
        </div>
      </div>

      {/* KPI Row */}
      {isLoadingOverview ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div
              key={n}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3"
            >
              <div className="h-3 w-24 rounded bg-slate-200 dark:bg-white/10" />
              <div className="h-8 w-28 rounded bg-slate-200 dark:bg-white/10" />
              <div className="h-3 w-20 rounded bg-slate-200 dark:bg-white/10" />
            </div>
          ))}
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5">
          <div className="text-xs font-medium text-slate-400">Revenue</div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {formatMoney(analytics.revenueTotal)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">all time</div>
        </div>

        <Link
          to="/dashboard/users"
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 hover:border-[var(--accent)]/60 transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Total Users</div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {Number(analytics.userBreakdown.total || 0).toLocaleString("en-US")}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">all time</div>
        </Link>

        <Link
          to="/dashboard/users"
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 hover:border-[var(--accent)]/60 transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Total Subscriptions</div>
          <div className="mt-2 text-3xl font-extrabold text-slate-900 dark:text-white">
            {Number(analytics.totalSubscriptions || 0).toLocaleString("en-US")}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">all time</div>
        </Link>

        <Link
          to="/dashboard/users"
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 hover:border-amber-500/60 transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Expired Subscriptions</div>
          <div className="mt-2 text-3xl font-extrabold text-amber-500">
            {Number(analytics.userBreakdown.expired || 0).toLocaleString("en-US")}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">all time</div>
        </Link>

        <button
          type="button"
          onClick={handleJumpToActive}
          className="text-left rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent)]/[0.06] dark:bg-[#0d2217] p-5 hover:border-[var(--accent)] transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-[var(--accent)]/80">
            <span>Active Now</span>
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)] animate-pulse" />
          </div>
          <div className="mt-2 text-3xl font-extrabold text-[var(--accent)]">
            {Number(presence.onlineCount || 0).toLocaleString("en-US")}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-[var(--accent)]/70">
            {Number(presence.watchingCount || 0).toLocaleString("en-US")} watching right now
          </div>
        </button>

        <Link
          to="/dashboard/users"
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 hover:border-[var(--accent)]/60 transition-colors"
        >
          <div className="text-xs font-medium text-slate-400">Active Subscriptions</div>
          <div className="mt-2 text-3xl font-extrabold text-[var(--accent)]">
            {Number(analytics.userBreakdown.active || 0).toLocaleString("en-US")}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">currently active</div>
        </Link>
      </div>
      )}

      {/* Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        <SignupsChart data={analytics.dailySignups} />
        <BreakdownCard breakdown={analytics.userBreakdown} />
        <PublishedMatchesCard
          matchesBySport={analytics.matchesBySport}
          matchesSummary={analytics.matchesSummary}
          className="md:col-span-2 xl:col-span-1"
        />
      </div>

      {/* Live Users & Recent Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* Live Users List */}
        <div
          id="live-users-section"
          className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-xs">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Live Users &amp; Stream Watchers
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                value={visitorSearch}
                onChange={(e) => setVisitorSearch(e.target.value)}
                placeholder="Search visitor..."
                className="w-36 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-[11px] font-normal text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setVisitorTab("all")}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                  visitorTab === "all"
                    ? "bg-[var(--accent)] text-slate-950 font-bold"
                    : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300"
                }`}
              >
                All Online ({presence.onlineCount})
              </button>
              <button
                type="button"
                onClick={() => setVisitorTab("watching")}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                  visitorTab === "watching"
                    ? "bg-[var(--accent)] text-slate-950 font-bold"
                    : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300"
                }`}
              >
                Watching Live ({presence.watchingCount})
              </button>
            </div>
          </div>

          {visibleVisitors.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              {visitorTab === "watching"
                ? "No users are actively watching a live stream right now."
                : "No visitors online right now. Open the public site in a tab to see live presence."}
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {visibleVisitors.map((v) => (
                <div
                  key={v.visitorId}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-5 py-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          v.isWatching ? "bg-[var(--accent)] animate-pulse" : "bg-blue-400"
                        }`}
                      />
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {v.name}
                      </span>
                      {v.email && (
                        <span className="text-[11px] text-slate-400 truncate">({v.email})</span>
                      )}
                      {v.role === "admin" ? (
                        <span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-400">
                          Admin
                        </span>
                      ) : v.hasPass ? (
                        <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                          Subscribed
                        </span>
                      ) : v.isGuest ? (
                        <span className="rounded-full bg-slate-200 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300">
                          Guest
                        </span>
                      ) : (
                        <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-400">
                          Free
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 pl-4 truncate">
                      {v.isWatching ? (
                        <span className="text-[var(--accent)] font-medium">
                          Watching: {v.matchTitle || v.matchSlug}
                        </span>
                      ) : (
                        `Browsing: ${v.path}`
                      )}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400 shrink-0 pl-4 sm:pl-0">
                    Active {formatTimeAgo(v.lastSeen, serverNowMs)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity Feed */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 px-5 py-3.5">
            <span className="text-sm font-bold text-slate-900 dark:text-white">
              Recent Activity
            </span>
            <input
              value={activitySearch}
              onChange={(e) => setActivitySearch(e.target.value)}
              placeholder="Search activity..."
              className="w-36 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          {isLoadingNotifs ? (
            <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="px-4 py-3 space-y-2 animate-pulse">
                  <div className="flex justify-between">
                    <div className="h-3.5 w-16 rounded-full bg-slate-200 dark:bg-white/10" />
                    <div className="h-3 w-12 rounded bg-slate-200 dark:bg-white/10" />
                  </div>
                  <div className="h-3 w-4/5 rounded bg-slate-200 dark:bg-white/10" />
                </div>
              ))}
            </div>
          ) : recentNotifications.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No recent activity recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-white/[0.06] max-h-80 overflow-y-auto">
              {recentNotifications.map((n) => {
                const meta = TYPE_META[n.type] || TYPE_META.visit;
                return (
                  <div key={n._id} className="px-4 py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {formatTimeAgo(n.createdAt, serverNowMs)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      {n.message}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/dashboard/matches"
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 hover:border-[var(--accent)]/60 transition-colors space-y-1"
        >
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            📅 Fetch &amp; Import Matches
          </div>
          <p className="text-xs text-slate-400">
            Browse TheSportsDB games and mirror logos automatically to your CDN.
          </p>
        </Link>

        <Link
          to="/dashboard/streams"
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 hover:border-[var(--accent)]/60 transition-colors space-y-1"
        >
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            📺 Manage Stream Sources
          </div>
          <p className="text-xs text-slate-400">
            Add Server 1, Server 2, and unlimited embed URLs for live matches.
          </p>
        </Link>

        <Link
          to="/dashboard/users"
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 hover:border-[var(--accent)]/60 transition-colors space-y-1"
        >
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            👥 Manage Users &amp; Passes
          </div>
          <p className="text-xs text-slate-400">
            Create, edit, suspend accounts, or grant custom expiring passes.
          </p>
        </Link>
      </div>
    </div>
  );
};

export default OverviewPage;
