import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal/ConfirmDeleteModal";
import {
  formatLocalGroupHeader,
  isMatchFinished,
  isMatchLive,
  parseMatchTimestamp,
} from "../../utils/matchTime";

const SESSION_KEY = "centgo_admin_fetched_matches";
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function BadgeUrlField({ label, value, onChange, axiosSecure, onNotify }) {
  const fileRef = useRef(null);
  const uploadMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: (res) => {
      const url = res?.data?.url || "";
      if (url) {
        onChange(url);
        onNotify?.("success", `${label} uploaded to CDN!`);
      }
    },
    onError: (err) => {
      onNotify?.(
        "error",
        err?.response?.data?.error || `Failed to upload ${label.toLowerCase()} to CDN.`
      );
    },
    onSettled: () => {
      if (fileRef.current) fileRef.current.value = "";
    },
  });

  const handleFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      onNotify?.("error", "Image must be 5 MB or smaller.");
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => onNotify?.("error", "Failed to read the selected image file.");
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <label className="block text-slate-500 mb-1">{label}</label>
      <div className="flex items-center gap-1.5">
        {value && (
          <img
            key={value}
            src={value}
            alt={label}
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
            className="h-8 w-8 rounded-lg object-contain bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/10 p-0.5 shrink-0"
          />
        )}
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... or upload"
          className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          onChange={handleFile}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploadMutation.isPending}
          onClick={() => fileRef.current?.click()}
          className="rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-white/5 px-2.5 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer shrink-0 disabled:opacity-50"
        >
          {uploadMutation.isPending ? "..." : "Upload"}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange("")}
            title="Clear"
            className="rounded-xl border border-red-500/30 px-2 py-2 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
          >
            ✕
          </button>
        )}
      </div>
    </div>
  );
}

function isMirroredCdn(url) {
  return typeof url === "string" && /cdn\.postandhost\.site/i.test(url);
}

function loadFetchedState() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.events)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function BadgeThumb({ src, name }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setFailed(true)}
        className="h-5 w-5 object-contain shrink-0"
        loading="lazy"
      />
    );
  }
  const initials = String(name || "?")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 dark:bg-white/10 text-[9px] font-bold text-slate-600 dark:text-slate-300">
      {initials}
    </span>
  );
}

const MatchesPage = () => {
  const axiosPublic = useAxiosPublic();
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();
  const { matchDurationHours: globalDurationHours } = useSiteSettings();

  const [tab, setTab] = useState("fetch");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // Fetch tab state
  const [fetchSport, setFetchSport] = useState("all");
  const [fetchLeagueId, setFetchLeagueId] = useState("");
  const [fetchDate, setFetchDate] = useState("");
  const [fetchSearch, setFetchSearch] = useState("");
  const [fetchNewOnly, setFetchNewOnly] = useState(false);
  const [fetchedState, setFetchedState] = useState(loadFetchedState);
  const [selectedSlugs, setSelectedSlugs] = useState([]);

  useEffect(() => {
    try {
      if (fetchedState) {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(fetchedState));
      } else {
        sessionStorage.removeItem(SESSION_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [fetchedState]);

  // Platform Matches tab state
  const STORED_PAGE_SIZE = 20;
  const [dbSport, setDbSport] = useState("all");
  const [dbStatus, setDbStatus] = useState("all");
  const [dbQuery, setDbQuery] = useState("");
  const [dbPage, setDbPage] = useState(1);
  const [editingMatch, setEditingMatch] = useState(null);
  const [activeChannelRowIdx, setActiveChannelRowIdx] = useState(null);
  const [activeChannelField, setActiveChannelField] = useState("label");

  useEffect(() => {
    setDbPage(1);
  }, [dbSport, dbStatus, dbQuery]);
  const [editingDetails, setEditingDetails] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [importingSlugs, setImportingSlugs] = useState([]);
  const [modalSources, setModalSources] = useState([{ label: "Server 1", url: "" }]);
  const [modalDuration, setModalDuration] = useState("");

  // Custom Match form state
  const [customForm, setCustomForm] = useState(() => ({
    sport: "soccer",
    strLeague: "",
    strLeagueBadge: "",
    strHomeTeam: "",
    strAwayTeam: "",
    strHomeTeamBadge: "",
    strAwayTeamBadge: "",
    backgroundUrl: "",
    slug: "",
    dateEvent: new Date().toISOString().slice(0, 10),
    strTime: "20:00",
    strVenue: "",
    durationHours: "",
    isPublished: true,
  }));
  const [customSources, setCustomSources] = useState([
    { label: "Server 1", url: "" },
  ]);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 3000);
  };

  const { data: sports = [] } = useQuery({
    queryKey: ["sports"],
    queryFn: async () => (await axiosPublic.get("/sports")).data?.sports || [],
  });

  const { data: fetchLeaguesData = { leagues: [] } } = useQuery({
    queryKey: ["leagues", fetchSport],
    queryFn: async () =>
      (await axiosPublic.get(`/leagues?sport=${encodeURIComponent(fetchSport)}`)).data,
    enabled: fetchSport !== "all",
  });

  const fetchApiMutation = useMutation({
    mutationFn: async ({ sport, leagueId, date, force = false }) => {
      const params = new URLSearchParams({ sport });
      if (force) params.set("refresh", "1");
      if (leagueId) params.set("leagueId", leagueId);
      if (date) params.set("date", date);
      return (await axiosSecure.get(`/admin/matches/fetch?${params.toString()}`)).data;
    },
    onSuccess: (data, variables) => {
      setSelectedSlugs([]);
      setFetchSearch("");
      setFetchedState({
        sport: variables.sport,
        leagueId: variables.leagueId,
        date: variables.date,
        source: data?.source || "",
        events: Array.isArray(data?.events) ? data.events : [],
        fetchedAt: Date.now(),
      });
      const count = Array.isArray(data?.events) ? data.events.length : 0;
      showToast(
        "success",
        `Fetched ${count} match${count === 1 ? "" : "es"}${
          variables.sport === "all" ? " across all sports" : ""
        }.`
      );
    },
    onError: (err) => {
      showToast(
        "error",
        err?.response?.data?.error || "Failed to fetch matches from TheSportsDB."
      );
    },
  });

  const { data: allDbMatchesData = { matches: [] } } = useQuery({
    queryKey: ["admin-matches", "index"],
    queryFn: async () => (await axiosSecure.get("/admin/matches")).data,
  });

  const { data: channelsData = [] } = useQuery({
    queryKey: ["admin-channels"],
    queryFn: async () => (await axiosSecure.get("/admin/channels")).data?.channels || [],
    enabled: Boolean(editingMatch),
  });

  const { data: dbMatchesData = { count: 0, matches: [] }, isLoading: isLoadingDb } = useQuery({
    queryKey: ["admin-matches", dbSport, dbStatus, dbQuery],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (dbSport !== "all") params.set("sport", dbSport);
      if (dbStatus === "published" || dbStatus === "hidden") params.set("status", dbStatus);
      if (dbQuery.trim()) params.set("q", dbQuery.trim());
      return (await axiosSecure.get(`/admin/matches?${params.toString()}`)).data;
    },
    placeholderData: (prev) => prev,
  });

  const invalidateMatchQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-matches"] });
    queryClient.invalidateQueries({ queryKey: ["admin-streams"] });
    queryClient.invalidateQueries({ queryKey: ["events"] });
    queryClient.invalidateQueries({ queryKey: ["event"] });
  };

  const importMutation = useMutation({
    mutationFn: (matches) => axiosSecure.post("/admin/matches/import", { matches }),
    onMutate: (matches) => {
      setImportingSlugs(matches.map((m) => m.slug).filter(Boolean));
    },
    onSuccess: (res) => {
      const count = res.data?.importedCount || 0;
      const mirrored = res.data?.mirroredLogosCount || 0;
      setSelectedSlugs([]);
      invalidateMatchQueries();
      showToast(
        "success",
        `Added ${count} match${count === 1 ? "" : "es"} to your platform${
          mirrored > 0 ? ` (${mirrored} logo${mirrored === 1 ? "" : "s"} saved to your CDN)` : ""
        }!`
      );
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to import matches.");
    },
    onSettled: () => {
      setImportingSlugs([]);
    },
  });

  const createCustomMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/matches/custom", payload),
    onSuccess: () => {
      invalidateMatchQueries();
      setCustomForm((prev) => ({
        ...prev,
        strHomeTeam: "",
        strAwayTeam: "",
        strHomeTeamBadge: "",
        strAwayTeamBadge: "",
        backgroundUrl: "",
        slug: "",
        strVenue: "",
        durationHours: "",
      }));
      setCustomSources([{ label: "Server 1", url: "" }]);
      showToast("success", "Custom match created and stored in MongoDB!");
      setTab("platform");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to create match.");
    },
  });

  const updateMatchMutation = useMutation({
    mutationFn: ({ id, updates }) => axiosSecure.patch(`/admin/matches/${id}`, updates),
    onSuccess: () => {
      invalidateMatchQueries();
      setEditingMatch(null);
      setEditingDetails(null);
      showToast("success", "Match updated.");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to update match.");
    },
  });

  const deleteMatchMutation = useMutation({
    mutationFn: (id) => axiosSecure.delete(`/admin/matches/${id}`),
    onSuccess: () => {
      invalidateMatchQueries();
      setDeleteTarget(null);
      showToast("success", "Match removed from database.");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to delete match.");
    },
  });

  const sportNameBySlug = useMemo(() => {
    const map = new Map();
    for (const s of sports) {
      map.set(s.slug, s.name);
    }
    return map;
  }, [sports]);

  const { dbSlugSet, dbEventIdSet } = useMemo(() => {
    const slugs = new Set();
    const ids = new Set();
    for (const m of allDbMatchesData.matches || []) {
      if (m.slug) slugs.add(m.slug);
      if (m.idEvent) ids.add(String(m.idEvent));
    }
    return { dbSlugSet: slugs, dbEventIdSet: ids };
  }, [allDbMatchesData.matches]);

  const fetchedEvents = useMemo(() => {
    const list = fetchedState?.events || [];
    return list.map((ev) => ({
      ...ev,
      inDb: dbSlugSet.has(ev.slug) || dbEventIdSet.has(String(ev.idEvent)),
    }));
  }, [fetchedState, dbSlugSet, dbEventIdSet]);

  const visibleFetchedEvents = useMemo(() => {
    const needle = fetchSearch.trim().toLowerCase();
    return fetchedEvents.filter((ev) => {
      if (fetchNewOnly && ev.inDb) return false;
      if (!needle) return true;
      return [ev.strEvent, ev.strHomeTeam, ev.strAwayTeam, ev.strLeague, ev.sport, ev.strSport]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(needle));
    });
  }, [fetchedEvents, fetchSearch, fetchNewOnly]);

  const groupedFetchedEvents = useMemo(() => {
    const map = new Map();
    for (const ev of visibleFetchedEvents) {
      const key = ev.dateEvent || "Upcoming";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    }
    return Array.from(map.entries());
  }, [visibleFetchedEvents]);

  const liveMatches = useMemo(() => {
    const all = allDbMatchesData.matches || [];
    return all
      .filter((m) => isMatchLive(m, now, globalDurationHours))
      .sort((a, b) => {
        const aMissing =
          a.isPublished &&
          !(Array.isArray(a.sources) && a.sources.some((s) => s?.url))
            ? 1
            : 0;
        const bMissing =
          b.isPublished &&
          !(Array.isArray(b.sources) && b.sources.some((s) => s?.url))
            ? 1
            : 0;
        if (aMissing !== bMissing) return bMissing - aMissing;
        const tsA = parseMatchTimestamp(a);
        const tsB = parseMatchTimestamp(b);
        if (Number.isFinite(tsA) && Number.isFinite(tsB)) return tsA - tsB;
        return 0;
      });
  }, [allDbMatchesData.matches, now, globalDurationHours]);

  const platformStats = useMemo(() => {
    const all = allDbMatchesData.matches || [];
    const liveNoServer = liveMatches.filter(
      (m) =>
        m.isPublished &&
        !(Array.isArray(m.sources) && m.sources.some((s) => s?.url))
    ).length;
    return {
      live: liveMatches.length,
      liveNoServer,
      total: all.length,
      published: all.filter((m) => m.isPublished).length,
      withServers: all.filter((m) => Array.isArray(m.sources) && m.sources.some((s) => s?.url))
        .length,
    };
  }, [allDbMatchesData.matches, liveMatches]);

  const isFetchingApi = fetchApiMutation.isPending;
  const selectableEvents = visibleFetchedEvents.filter((e) => !e.inDb);
  const platformMatches = useMemo(() => {
    const raw = dbMatchesData.matches || [];
    const byStatus =
      dbStatus === "live"
        ? raw.filter((m) => isMatchLive(m, now, globalDurationHours))
        : dbStatus === "ended"
        ? raw.filter((m) => isMatchFinished(m, now, globalDurationHours))
        : dbStatus === "active"
        ? raw.filter((m) => !isMatchFinished(m, now, globalDurationHours))
        : raw;

    const q = dbQuery.trim().toLowerCase();
    const filtered = !q
      ? byStatus
      : byStatus.filter((m) =>
          [
            m.strEvent,
            m.strHomeTeam,
            m.strAwayTeam,
            m.strLeague,
            m.sport,
            m.slug,
            m.dateEvent,
          ]
            .filter(Boolean)
            .some((val) => String(val).toLowerCase().includes(q))
        );

    return [...filtered].sort((a, b) => {
      const rank = (m) => {
        if (isMatchLive(m, now, globalDurationHours)) {
          const hasServer = Array.isArray(m.sources) && m.sources.some((s) => s?.url);
          return m.isPublished && !hasServer ? 0 : 1;
        }
        return isMatchFinished(m, now, globalDurationHours) ? 3 : 2;
      };
      const rA = rank(a);
      const rB = rank(b);
      if (rA !== rB) return rA - rB;
      const tsA = parseMatchTimestamp(a);
      const tsB = parseMatchTimestamp(b);
      if (Number.isFinite(tsA) && Number.isFinite(tsB)) return tsA - tsB;
      return 0;
    });
  }, [dbMatchesData.matches, dbStatus, dbQuery, now, globalDurationHours]);

  const totalDbPages = Math.max(1, Math.ceil(platformMatches.length / STORED_PAGE_SIZE));
  const safeDbPage = Math.min(dbPage, totalDbPages);
  const paginatedPlatformMatches = useMemo(() => {
    const start = (safeDbPage - 1) * STORED_PAGE_SIZE;
    return platformMatches.slice(start, start + STORED_PAGE_SIZE);
  }, [platformMatches, safeDbPage]);

  const handleTriggerFetch = (e, force = false) => {
    e?.preventDefault();
    fetchApiMutation.mutate({
      sport: fetchSport,
      leagueId: fetchSport === "all" ? "" : fetchLeagueId,
      date: fetchDate,
      force,
    });
  };

  const handleClearFetched = () => {
    setFetchedState(null);
    setSelectedSlugs([]);
    setFetchSearch("");
  };

  const toggleSelect = (slug) => {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  };

  const handleBulkImport = () => {
    const toImport = fetchedEvents.filter((e) => selectedSlugs.includes(e.slug));
    if (toImport.length === 0) return;
    importMutation.mutate(toImport);
  };

  const openServersModal = (match) => {
    setEditingMatch(match);
    setActiveChannelRowIdx(null);
    const existing = Array.isArray(match.sources) && match.sources.length > 0
      ? match.sources
      : [{ label: "Server 1", url: "" }];
    setModalSources(existing);
    setModalDuration(match.durationHours ? String(match.durationHours) : "");
  };

  const handleSaveModalSources = (e) => {
    e.preventDefault();
    if (!editingMatch) return;
    const valid = modalSources.filter((s) => s.url.trim());
    const invalidUrl = valid.find((s) => !/^https?:\/\/\S+/i.test(s.url.trim()));
    if (invalidUrl) {
      showToast(
        "error",
        `Invalid server URL "${invalidUrl.url}". Select a channel from the list or enter a valid http(s):// URL.`
      );
      return;
    }
    updateMatchMutation.mutate({
      id: editingMatch._id,
      updates: {
        sources: valid,
        durationHours: modalDuration.trim() === "" ? null : Number(modalDuration),
      },
    });
  };

  const openEditDetailsModal = (match) => {
    setEditingDetails({
      _id: match._id,
      slug: match.slug || "",
      sport: match.sport || "soccer",
      strLeague: match.strLeague || "",
      strLeagueBadge: match.strLeagueBadge || "",
      strHomeTeam: match.strHomeTeam || "",
      strAwayTeam: match.strAwayTeam || "",
      strEvent: match.strEvent || "",
      strHomeTeamBadge: match.strHomeTeamBadge || "",
      strAwayTeamBadge: match.strAwayTeamBadge || "",
      backgroundUrl: match.backgroundUrl || "",
      dateEvent: match.dateEvent || "",
      strTime: String(match.strTime || "").slice(0, 5),
      strVenue: match.strVenue || "",
      durationHours: match.durationHours ? String(match.durationHours) : "",
      isPublished: Boolean(match.isPublished),
    });
  };

  const handleSaveEditDetails = (e) => {
    e.preventDefault();
    if (!editingDetails) return;
    const home = editingDetails.strHomeTeam.trim();
    const away = editingDetails.strAwayTeam.trim();
    const strEvent =
      editingDetails.strEvent.trim() || (away ? `${home} vs ${away}` : home);
    const cleanDate = editingDetails.dateEvent.trim();
    const cleanTime = editingDetails.strTime.trim() || "00:00";
    const normalizedTime = cleanTime.length === 5 ? `${cleanTime}:00` : cleanTime;
    const strTimestamp = cleanDate ? `${cleanDate}T${normalizedTime}Z` : undefined;

    updateMatchMutation.mutate({
      id: editingDetails._id,
      updates: {
        slug: editingDetails.slug.trim(),
        sport: editingDetails.sport,
        strLeague: editingDetails.strLeague.trim(),
        strLeagueBadge: editingDetails.strLeagueBadge.trim(),
        strHomeTeam: home,
        strAwayTeam: away,
        strEvent,
        strHomeTeamBadge: editingDetails.strHomeTeamBadge.trim(),
        strAwayTeamBadge: editingDetails.strAwayTeamBadge.trim(),
        backgroundUrl: editingDetails.backgroundUrl.trim(),
        dateEvent: cleanDate,
        strTime: normalizedTime,
        ...(strTimestamp ? { strTimestamp } : {}),
        strVenue: editingDetails.strVenue.trim(),
        durationHours:
          editingDetails.durationHours.trim() === ""
            ? null
            : Number(editingDetails.durationHours),
        isPublished: Boolean(editingDetails.isPublished),
      },
    });
  };

  const handleCreateCustom = (e) => {
    e.preventDefault();
    const validSources = customSources.filter((s) => s.url.trim());
    createCustomMutation.mutate({
      ...customForm,
      sources: validSources,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Matches &amp; Import
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Fetch upcoming games from TheSportsDB, mirror team &amp; league logos to your CDN on
          import, and manage duration &amp; streams in MongoDB.
        </p>
      </div>

      {/* Summary Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setTab("platform");
            setDbStatus("live");
            setDbSport("all");
            setDbQuery("");
          }}
          className="text-left rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-4 py-3 hover:border-[var(--accent)]/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {platformStats.live > 0 && (
              <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
            )}
            <span>Live Now</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-extrabold text-[var(--accent)]">
              {platformStats.live}
            </span>
            {platformStats.liveNoServer > 0 && (
              <span className="text-[10px] font-bold text-amber-500">
                {platformStats.liveNoServer} no server
              </span>
            )}
          </div>
        </button>
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Total in Platform
          </div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white">
            {platformStats.total}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Published
          </div>
          <div className="text-xl font-extrabold text-[var(--accent)]">{platformStats.published}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-4 py-3">
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            With Stream Servers
          </div>
          <div className="text-xl font-extrabold text-slate-900 dark:text-white">
            {platformStats.withServers}
          </div>
        </div>
      </div>

      {/* Pinned Live Now — Fast Server Control */}
      {liveMatches.length > 0 && (
        <div className="rounded-2xl border border-[var(--accent)]/40 bg-white dark:bg-[var(--bg-surface)] overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--accent)]/20 bg-[var(--accent)]/10 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse" />
              <span>Live Now — Fast Server Control ({liveMatches.length})</span>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-300">
              Click Change Server to swap feeds instantly
            </span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06] max-h-72 overflow-y-auto">
            {liveMatches.map((m) => {
              const validSources = Array.isArray(m.sources)
                ? m.sources.filter((s) => s?.url)
                : [];
              return (
                <div
                  key={m._id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <BadgeThumb src={m.strHomeTeamBadge} name={m.strHomeTeam} />
                      <span className="font-bold text-slate-900 dark:text-white truncate">
                        {m.strEvent}
                      </span>
                      {m.strAwayTeam && (
                        <BadgeThumb src={m.strAwayTeamBadge} name={m.strAwayTeam} />
                      )}
                      {!m.isPublished && (
                        <span className="shrink-0 rounded-full bg-slate-200 dark:bg-white/10 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                          Hidden
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                      <span>{m.strLeague}</span>
                      <span>·</span>
                      {validSources.length > 0 ? (
                        validSources.map((s, idx) => (
                          <span
                            key={idx}
                            className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]"
                          >
                            {s.label || `Server ${idx + 1}`}
                          </span>
                        ))
                      ) : (
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                          ⚠ No Server
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openServersModal(m)}
                      className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-3.5 py-1 text-[11px] font-bold text-slate-950 cursor-pointer transition-colors"
                    >
                      Change Server
                    </button>
                    <Link
                      to={`/match/${m.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
                    >
                      Watch ↗
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {feedback.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            feedback.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-400"
              : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "fetch", label: "Fetch from API" },
          { id: "platform", label: `Platform Matches (${platformMatches.length})` },
          { id: "custom", label: "Create Custom Match" },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === item.id
                ? "bg-[var(--accent)] text-slate-950 font-bold"
                : "border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]/60"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: FETCH FROM API */}
      {tab === "fetch" && (
        <div className="space-y-4">
          <form
            onSubmit={handleTriggerFetch}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end"
          >
            <div>
              <label className="block text-slate-500 mb-1">Sport</label>
              <select
                value={fetchSport}
                onChange={(e) => {
                  setFetchSport(e.target.value);
                  setFetchLeagueId("");
                }}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">All Sports</option>
                {sports.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">League</label>
              <select
                disabled={fetchSport === "all"}
                value={fetchLeagueId}
                onChange={(e) => setFetchLeagueId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none disabled:opacity-50"
              >
                <option value="">
                  {fetchSport === "all"
                    ? "All Leagues (choose a sport to filter)"
                    : "All Leagues"}
                </option>
                {fetchSport !== "all" &&
                  (fetchLeaguesData.leagues || []).map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Date (optional)</label>
              <input
                type="date"
                value={fetchDate}
                onChange={(e) => setFetchDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={isFetchingApi}
                className="flex-1 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 py-2.5 px-5 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {isFetchingApi ? "Fetching..." : "Fetch from API"}
              </button>
              <button
                type="button"
                disabled={isFetchingApi}
                onClick={() => handleTriggerFetch(null, true)}
                title="Bypass 5-min cache and fetch fresh from TheSportsDB"
                className="rounded-full border border-slate-200 dark:border-white/15 px-3.5 py-2.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-50 cursor-pointer"
              >
                ↻
              </button>
            </div>
          </form>

          {!fetchedState && !isFetchingApi ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 bg-white dark:bg-[var(--bg-surface)] p-10 text-center text-xs text-slate-400">
              Choose All Sports or a specific sport (and optional league or date) above, then click{" "}
              <strong className="text-[var(--accent)]">Fetch from API</strong> to load available games.
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
              {/* Bulk Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-bold text-slate-900 dark:text-white">
                    Fetched Games ({visibleFetchedEvents.length}
                    {fetchSearch.trim() ? ` / ${fetchedEvents.length}` : ""})
                  </span>
                  {fetchedState?.source === "fallback" ? (
                    <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-400">
                      Fallback Sample Data
                    </span>
                  ) : fetchedState?.source === "api" ? (
                    <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                      Live TheSportsDB API
                    </span>
                  ) : null}
                  {fetchedState?.sport === "all" && (
                    <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      All Sports
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={fetchSearch}
                    onChange={(e) => setFetchSearch(e.target.value)}
                    placeholder="Filter fetched games..."
                    className="w-44 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setFetchNewOnly((v) => !v)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      fetchNewOnly
                        ? "bg-[var(--accent)]/20 border border-[var(--accent)]/50 text-[var(--accent)]"
                        : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]"
                    }`}
                  >
                    New Only
                  </button>
                  {selectableEvents.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectedSlugs(selectableEvents.map((e) => e.slug))}
                        className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
                      >
                        Select All New
                      </button>
                      {selectedSlugs.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSelectedSlugs([])}
                          className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-500 hover:text-white cursor-pointer"
                        >
                          Clear Selection
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={handleClearFetched}
                    disabled={isFetchingApi}
                    className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-500 hover:text-red-400 hover:border-red-500/40 disabled:opacity-40 cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    disabled={selectedSlugs.length === 0 || importMutation.isPending}
                    onClick={handleBulkImport}
                    className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-40 px-4 py-1.5 text-[11px] font-bold text-slate-950 cursor-pointer"
                  >
                    {importMutation.isPending
                      ? "Uploading logos to CDN & saving..."
                      : `Add Selected (${selectedSlugs.length})`}
                  </button>
                </div>
              </div>

              {isFetchingApi ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Fetching games from TheSportsDB...
                </div>
              ) : visibleFetchedEvents.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  {fetchSearch.trim() || fetchNewOnly
                    ? "No fetched games match your current filter."
                    : "No games returned for this filter."}
                </div>
              ) : (
                <div>
                  {groupedFetchedEvents.map(([dateKey, items]) => (
                    <div key={dateKey}>
                      <div className="flex items-center gap-2 border-y border-slate-200 dark:border-white/[0.06] bg-slate-50/80 dark:bg-[#0d111a] px-5 py-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        <span className="h-3.5 w-[3px] rounded-full bg-[var(--accent)]" />
                        <span>{dateKey}</span>
                        <span className="text-slate-400 font-normal">({items.length})</span>
                      </div>
                      <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                        {items.map((ev) => {
                          const checked = selectedSlugs.includes(ev.slug);
                          const sportBadgeLabel =
                            sportNameBySlug.get(ev.sport) || ev.strSport || ev.sport;
                          return (
                            <div
                              key={ev.slug}
                              className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 py-3.5 text-xs hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                            >
                              <div className="flex items-start md:items-center gap-3 min-w-0 flex-1">
                                <input
                                  type="checkbox"
                                  disabled={ev.inDb}
                                  checked={checked}
                                  onChange={() => toggleSelect(ev.slug)}
                                  className="mt-1 md:mt-0 h-4 w-4 accent-[var(--accent)] cursor-pointer disabled:opacity-40 shrink-0"
                                />
                                <div className="min-w-0 flex-1 space-y-1">
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                    {fetchedState?.sport === "all" && sportBadgeLabel && (
                                      <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                        {sportBadgeLabel}
                                      </span>
                                    )}
                                    <BadgeThumb src={ev.strLeagueBadge} name={ev.strLeague} />
                                    <span className="truncate">{ev.strLeague}</span>
                                    <span>·</span>
                                    <span>
                                      {formatLocalGroupHeader(ev)} ({String(ev.strTime || "").slice(0, 5)} UTC)
                                    </span>
                                    {isMatchLive(ev, now, globalDurationHours) ? (
                                      <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                                        LIVE
                                      </span>
                                    ) : isMatchFinished(ev, now, globalDurationHours) ? (
                                      <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-400">
                                        Ended
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                                    <BadgeThumb src={ev.strHomeTeamBadge} name={ev.strHomeTeam} />
                                    <span>{ev.strHomeTeam}</span>
                                    <span className="text-xs font-normal text-slate-400">vs</span>
                                    <BadgeThumb src={ev.strAwayTeamBadge} name={ev.strAwayTeam} />
                                    <span>{ev.strAwayTeam || "TBA"}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 justify-end">
                                {ev.inDb ? (
                                  <span className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-[11px] font-bold text-[var(--accent)]">
                                    In Platform
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={importingSlugs.includes(ev.slug)}
                                    onClick={() => importMutation.mutate([ev])}
                                    className="rounded-full border border-[var(--accent)]/50 px-3.5 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-slate-950 disabled:opacity-50 transition-colors cursor-pointer"
                                  >
                                    {importingSlugs.includes(ev.slug) ? "Saving..." : "+ Add"}
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PLATFORM MATCHES (IN DB) */}
      {tab === "platform" && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <select
              value={dbSport}
              onChange={(e) => setDbSport(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="all">All Sports</option>
              {sports.map((s) => (
                <option key={s.slug} value={s.slug}>
                  {s.name}
                </option>
              ))}
            </select>

            <select
              value={dbStatus}
              onChange={(e) => setDbStatus(e.target.value)}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="live">Live Now Only</option>
              <option value="active">Active / Upcoming Only</option>
              <option value="ended">Ended Games Only</option>
              <option value="published">Published Only</option>
              <option value="hidden">Hidden Only</option>
            </select>

            <input
              value={dbQuery}
              onChange={(e) => setDbQuery(e.target.value)}
              placeholder="Search team, league, or slug..."
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
            <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Stored Matches ({platformMatches.length})
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative flex-1 sm:w-64">
                  <input
                    value={dbQuery}
                    onChange={(e) => setDbQuery(e.target.value)}
                    placeholder="Search stored matches..."
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1.5 pr-7 text-xs text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                  {dbQuery && (
                    <button
                      type="button"
                      onClick={() => setDbQuery("")}
                      aria-label="Clear match search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-white cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>
            </div>

            {isLoadingDb ? (
              <div className="p-6 text-xs text-slate-400">Loading platform matches...</div>
            ) : platformMatches.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-400 space-y-2">
                <p>No matches stored in MongoDB yet.</p>
                <button
                  type="button"
                  onClick={() => setTab("fetch")}
                  className="rounded-full bg-[var(--accent)] px-4 py-1.5 text-[11px] font-bold text-slate-950 cursor-pointer"
                >
                  Fetch Matches from API
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
                {paginatedPlatformMatches.map((m) => {
                  const serverCount = Array.isArray(m.sources) ? m.sources.length : 0;
                  const onCdn =
                    isMirroredCdn(m.strHomeTeamBadge) ||
                    isMirroredCdn(m.strAwayTeamBadge) ||
                    isMirroredCdn(m.strLeagueBadge);
                  return (
                    <div
                      key={m._id}
                      className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 px-5 py-3.5 text-xs"
                    >
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                          <BadgeThumb src={m.strLeagueBadge} name={m.strLeague} />
                          <span>{m.strLeague}</span>
                          <span>·</span>
                          <span>
                            {formatLocalGroupHeader(m)} ({String(m.strTime || "").slice(0, 5)} UTC)
                          </span>
                          {isMatchLive(m, now, globalDurationHours) ? (
                            serverCount > 0 || !m.isPublished ? (
                              <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                                LIVE
                              </span>
                            ) : null
                          ) : isMatchFinished(m, now, globalDurationHours) ? (
                            <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-400">
                              Ended
                            </span>
                          ) : null}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              m.isPublished
                                ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                                : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-300"
                            }`}
                          >
                            {m.isPublished ? "Published" : "Hidden"}
                          </span>
                          <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                            {serverCount} Server{serverCount === 1 ? "" : "s"}
                          </span>
                          {m.isPublished && serverCount === 0 && isMatchLive(m, now, globalDurationHours) && (
                            <span className="rounded-full border border-amber-500/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                              ⚠ LIVE · No Server
                            </span>
                          )}
                          {onCdn && (
                            <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-bold text-blue-400">
                              CDN
                            </span>
                          )}
                          {m.durationHours ? (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                              {m.durationHours}h
                            </span>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                          <BadgeThumb src={m.strHomeTeamBadge} name={m.strHomeTeam} />
                          <span className="truncate">{m.strEvent}</span>
                          {m.strAwayTeam && (
                            <BadgeThumb src={m.strAwayTeamBadge} name={m.strAwayTeam} />
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditDetailsModal(m)}
                          className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openServersModal(m)}
                          className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 cursor-pointer"
                        >
                          Servers
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateMatchMutation.mutate({
                              id: m._id,
                              updates: { isPublished: !m.isPublished },
                            })
                          }
                          className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
                        >
                          {m.isPublished ? "Hide" : "Publish"}
                        </button>
                        <Link
                          to={`/match/${m.slug}`}
                          className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)]"
                        >
                          View
                        </Link>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(m)}
                          className="rounded-full border border-red-500/30 px-3 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {platformMatches.length > STORED_PAGE_SIZE && (
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 dark:border-white/10 px-5 py-3 text-xs text-slate-500 dark:text-slate-400">
                <span>
                  Showing {(safeDbPage - 1) * STORED_PAGE_SIZE + 1}–
                  {Math.min(safeDbPage * STORED_PAGE_SIZE, platformMatches.length)} of{" "}
                  {platformMatches.length} matches
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeDbPage <= 1}
                    onClick={() => setDbPage((p) => Math.max(1, p - 1))}
                    className="rounded-xl border border-slate-200 dark:border-white/10 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <span className="px-1 font-semibold text-slate-700 dark:text-slate-200">
                    Page {safeDbPage} of {totalDbPages}
                  </span>
                  <button
                    type="button"
                    disabled={safeDbPage >= totalDbPages}
                    onClick={() => setDbPage((p) => Math.min(totalDbPages, p + 1))}
                    className="rounded-xl border border-slate-200 dark:border-white/10 px-3 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: CREATE CUSTOM MATCH */}
      {tab === "custom" && (
        <form
          onSubmit={handleCreateCustom}
          className="max-w-2xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-6 space-y-5 text-xs"
        >
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Create Custom Match / PPV Event
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Sport *</label>
              <select
                required
                value={customForm.sport}
                onChange={(e) => setCustomForm((p) => ({ ...p, sport: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              >
                {sports.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">League / Event Name</label>
              <input
                value={customForm.strLeague}
                onChange={(e) => setCustomForm((p) => ({ ...p, strLeague: e.target.value }))}
                placeholder="e.g. UFC PPV / Friendly"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Home Team / Event Title *</label>
              <input
                required
                value={customForm.strHomeTeam}
                onChange={(e) => setCustomForm((p) => ({ ...p, strHomeTeam: e.target.value }))}
                placeholder="e.g. Fighter A or Real Madrid"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Away Team (optional)</label>
              <input
                value={customForm.strAwayTeam}
                onChange={(e) => setCustomForm((p) => ({ ...p, strAwayTeam: e.target.value }))}
                placeholder="e.g. Fighter B or Barcelona"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <BadgeUrlField
              label="Home Badge URL"
              value={customForm.strHomeTeamBadge}
              onChange={(val) => setCustomForm((p) => ({ ...p, strHomeTeamBadge: val }))}
              axiosSecure={axiosSecure}
              onNotify={showToast}
            />

            <BadgeUrlField
              label="Away Badge URL"
              value={customForm.strAwayTeamBadge}
              onChange={(val) => setCustomForm((p) => ({ ...p, strAwayTeamBadge: val }))}
              axiosSecure={axiosSecure}
              onNotify={showToast}
            />

            <BadgeUrlField
              label="League Badge URL"
              value={customForm.strLeagueBadge}
              onChange={(val) => setCustomForm((p) => ({ ...p, strLeagueBadge: val }))}
              axiosSecure={axiosSecure}
              onNotify={showToast}
            />

            <BadgeUrlField
              label="Background Image URL"
              value={customForm.backgroundUrl}
              onChange={(val) => setCustomForm((p) => ({ ...p, backgroundUrl: val }))}
              axiosSecure={axiosSecure}
              onNotify={showToast}
            />

            <div>
              <label className="block text-slate-500 mb-1">Custom URL Slug (optional)</label>
              <input
                value={customForm.slug}
                onChange={(e) => setCustomForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="auto-generated if empty"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Venue</label>
              <input
                value={customForm.strVenue}
                onChange={(e) => setCustomForm((p) => ({ ...p, strVenue: e.target.value }))}
                placeholder="e.g. T-Mobile Arena"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Date *</label>
              <input
                required
                type="date"
                value={customForm.dateEvent}
                onChange={(e) => setCustomForm((p) => ({ ...p, dateEvent: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Time (HH:MM UTC)</label>
              <input
                type="time"
                value={customForm.strTime}
                onChange={(e) => setCustomForm((p) => ({ ...p, strTime: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Match Duration (Hours, optional)</label>
              <input
                type="number"
                min={0.5}
                max={24}
                step={0.5}
                value={customForm.durationHours}
                onChange={(e) => setCustomForm((p) => ({ ...p, durationHours: e.target.value }))}
                placeholder={`Default (${globalDurationHours}h)`}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={customForm.isPublished}
              onChange={(e) => setCustomForm((p) => ({ ...p, isPublished: e.target.checked }))}
              className="accent-[var(--accent)]"
            />
            Publish immediately on public website
          </label>

          {/* Optional Stream Servers */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700 dark:text-slate-200">
                Stream Servers (optional)
              </label>
              <button
                type="button"
                onClick={() =>
                  setCustomSources((prev) => [
                    ...prev,
                    { label: `Server ${prev.length + 1}`, url: "" },
                  ])
                }
                className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 cursor-pointer"
              >
                + Add Server
              </button>
            </div>
            {customSources.map((src, idx) => (
              <div key={idx} className="flex flex-col sm:flex-row gap-2">
                <input
                  value={src.label}
                  onChange={(e) =>
                    setCustomSources((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                    )
                  }
                  placeholder={`Server ${idx + 1}`}
                  className="sm:w-36 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="url"
                  value={src.url}
                  onChange={(e) =>
                    setCustomSources((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item))
                    )
                  }
                  placeholder="https://embed-player-url..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
                {customSources.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setCustomSources((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={createCustomMutation.isPending}
            className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-6 py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
          >
            {createCustomMutation.isPending ? "Creating..." : "Create Match"}
          </button>
        </form>
      )}

      {/* INLINE MODAL FOR EDITING SERVERS */}
      {editingMatch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4"
          onClick={() => setEditingMatch(null)}
        >
          <form
            onSubmit={handleSaveModalSources}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-6 space-y-4 text-xs shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Manage Match &amp; Servers
                </h2>
                <p className="text-[11px] text-slate-400">{editingMatch.strEvent}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMatch(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] p-3 space-y-1.5">
              <label className="block font-semibold text-slate-700 dark:text-slate-200">
                Match Duration Override (Hours)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0.5}
                  max={24}
                  step={0.5}
                  value={modalDuration}
                  onChange={(e) => setModalDuration(e.target.value)}
                  placeholder={`Global default (${globalDurationHours}h)`}
                  className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
                {modalDuration !== "" && (
                  <button
                    type="button"
                    onClick={() => setModalDuration("")}
                    className="text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
              <p className="text-[10px] text-slate-400">
                Leave empty to use the global default ({globalDurationHours}h) from Site Settings.
              </p>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
              {modalSources.map((src, idx) => {
                const rawLabel = String(src.label || "").trim();
                const rawUrl = String(src.url || "").trim();
                const isDefaultServerLabel = /^server\s*\d*$/i.test(rawLabel);
                const urlQuery = /^https?:\/\//i.test(rawUrl) ? "" : rawUrl;
                const q = (
                  activeChannelField === "url"
                    ? urlQuery
                    : isDefaultServerLabel
                    ? ""
                    : rawLabel
                ).toLowerCase();
                const allCh = Array.isArray(channelsData) ? channelsData : channelsData?.channels || [];
                const matchedChannels = q
                  ? allCh.filter((ch) =>
                      `${ch.name || ""} ${ch.category || ""}`.toLowerCase().includes(q)
                    )
                  : allCh;

                const showChannelPicker =
                  activeChannelRowIdx === idx &&
                  allCh.length > 0 &&
                  !(activeChannelField === "url" && /^https?:\/\//i.test(rawUrl));

                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] p-2.5 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        value={src.label}
                        onFocus={() => {
                          setActiveChannelRowIdx(idx);
                          setActiveChannelField("label");
                        }}
                        onBlur={() =>
                          setTimeout(() => {
                            setActiveChannelRowIdx((cur) => (cur === idx ? null : cur));
                          }, 180)
                        }
                        onChange={(e) => {
                          setActiveChannelRowIdx(idx);
                          setActiveChannelField("label");
                          setModalSources((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            )
                          );
                        }}
                        placeholder={`Server ${idx + 1} (or search channel)`}
                        className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={() => setModalSources((prev) => prev.filter((_, i) => i !== idx))}
                        className="rounded-lg px-2 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>

                    <input
                      type="text"
                      value={src.url}
                      onFocus={() => {
                        setActiveChannelRowIdx(idx);
                        setActiveChannelField("url");
                      }}
                      onBlur={() =>
                        setTimeout(() => {
                          setActiveChannelRowIdx((cur) => (cur === idx ? null : cur));
                        }, 180)
                      }
                      onChange={(e) => {
                        setActiveChannelRowIdx(idx);
                        setActiveChannelField("url");
                        setModalSources((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, url: e.target.value } : item
                          )
                        );
                      }}
                      placeholder="https://embed-player-url... or type channel name"
                      className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                    />

                    {showChannelPicker && (
                      <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b26] divide-y divide-slate-200 dark:divide-white/5">
                        {matchedChannels.length === 0 ? (
                          <div className="px-2.5 py-2 text-[11px] text-slate-400">
                            No matching channels found.
                          </div>
                        ) : (
                          matchedChannels.slice(0, 12).map((ch) => {
                            const chSources =
                              Array.isArray(ch.sources) && ch.sources.length > 0
                                ? ch.sources.filter((s) => s?.url)
                                : ch.url
                                ? [{ label: ch.name || "Server 1", url: ch.url }]
                                : [];
                            return (
                              <button
                                key={ch._id}
                                type="button"
                                disabled={chSources.length === 0}
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  const mapped = chSources.map((s, sIdx) => ({
                                    label:
                                      chSources.length === 1
                                        ? ch.name || s.label || `Server ${idx + 1}`
                                        : `${ch.name} - ${s.label || `Server ${sIdx + 1}`}`,
                                    url: s.url,
                                  }));
                                  setModalSources((prev) => {
                                    const next = [...prev];
                                    next.splice(idx, 1, ...mapped);
                                    return next;
                                  });
                                  setActiveChannelRowIdx(null);
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left hover:bg-slate-50 dark:hover:bg-white/5 disabled:opacity-40 cursor-pointer"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  {ch.logoUrl && (
                                    <img
                                      src={ch.logoUrl}
                                      alt=""
                                      className="h-4 w-4 rounded object-contain shrink-0"
                                    />
                                  )}
                                  <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                                    {ch.name}
                                  </span>
                                  {ch.category && (
                                    <span className="text-[10px] text-slate-400 shrink-0">
                                      ({ch.category})
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] font-bold text-[var(--accent)] shrink-0">
                                  Select
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  setModalSources((prev) => [
                    ...prev,
                    { label: `Server ${prev.length + 1}`, url: "" },
                  ])
                }
                className="rounded-full bg-[var(--accent)]/15 px-3.5 py-1.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 cursor-pointer"
              >
                + Add Server
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMatch(null)}
                  className="rounded-full border border-slate-200 dark:border-white/15 px-4 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateMatchMutation.isPending}
                  className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
                >
                  {updateMatchMutation.isPending ? "Saving..." : "Save Servers"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
      {/* EDIT MATCH DETAILS MODAL */}
      {editingDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4 py-6 overflow-y-auto"
          onClick={() => setEditingDetails(null)}
        >
          <form
            onSubmit={handleSaveEditDetails}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-6 space-y-4 text-xs shadow-2xl my-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Edit Match Details
                </h2>
                <p className="text-[11px] text-slate-400">{editingDetails.strEvent}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingDetails(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Sport *</label>
                <select
                  required
                  value={editingDetails.sport}
                  onChange={(e) =>
                    setEditingDetails((p) => ({ ...p, sport: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                >
                  {sports.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-500 mb-1">League / Event Name</label>
                <input
                  value={editingDetails.strLeague}
                  onChange={(e) =>
                    setEditingDetails((p) => ({ ...p, strLeague: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Home Team / Title *</label>
                <input
                  required
                  value={editingDetails.strHomeTeam}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingDetails((p) => ({
                      ...p,
                      strHomeTeam: val,
                      strEvent: p.strAwayTeam.trim()
                        ? `${val} vs ${p.strAwayTeam}`
                        : val,
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Away Team</label>
                <input
                  value={editingDetails.strAwayTeam}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEditingDetails((p) => ({
                      ...p,
                      strAwayTeam: val,
                      strEvent: val.trim()
                        ? `${p.strHomeTeam} vs ${val}`
                        : p.strHomeTeam,
                    }));
                  }}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-500 mb-1">Display Event Name *</label>
                <input
                  required
                  value={editingDetails.strEvent}
                  onChange={(e) =>
                    setEditingDetails((p) => ({ ...p, strEvent: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-500 mb-1">URL Slug *</label>
                <input
                  required
                  value={editingDetails.slug}
                  onChange={(e) =>
                    setEditingDetails((p) => ({ ...p, slug: e.target.value }))
                  }
                  placeholder="e.g. real-madrid-vs-barcelona"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 font-mono text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <BadgeUrlField
                label="Home Badge URL"
                value={editingDetails.strHomeTeamBadge}
                onChange={(val) =>
                  setEditingDetails((p) => ({ ...p, strHomeTeamBadge: val }))
                }
                axiosSecure={axiosSecure}
                onNotify={showToast}
              />

              <BadgeUrlField
                label="Away Badge URL"
                value={editingDetails.strAwayTeamBadge}
                onChange={(val) =>
                  setEditingDetails((p) => ({ ...p, strAwayTeamBadge: val }))
                }
                axiosSecure={axiosSecure}
                onNotify={showToast}
              />

              <BadgeUrlField
                label="League Badge URL"
                value={editingDetails.strLeagueBadge}
                onChange={(val) =>
                  setEditingDetails((p) => ({ ...p, strLeagueBadge: val }))
                }
                axiosSecure={axiosSecure}
                onNotify={showToast}
              />

              <BadgeUrlField
                label="Background Image URL"
                value={editingDetails.backgroundUrl}
                onChange={(val) =>
                  setEditingDetails((p) => ({ ...p, backgroundUrl: val }))
                }
                axiosSecure={axiosSecure}
                onNotify={showToast}
              />

              <div>
                <label className="block text-slate-500 mb-1">Venue</label>
                <input
                  value={editingDetails.strVenue}
                  onChange={(e) =>
                    setEditingDetails((p) => ({ ...p, strVenue: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Date *</label>
                <input
                  required
                  type="date"
                  value={editingDetails.dateEvent}
                  onChange={(e) =>
                    setEditingDetails((p) => ({ ...p, dateEvent: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Time (HH:MM UTC)</label>
                <input
                  type="time"
                  value={editingDetails.strTime}
                  onChange={(e) =>
                    setEditingDetails((p) => ({ ...p, strTime: e.target.value }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Duration (Hours, optional)</label>
                <input
                  type="number"
                  min={0.5}
                  max={24}
                  step={0.5}
                  value={editingDetails.durationHours}
                  onChange={(e) =>
                    setEditingDetails((p) => ({ ...p, durationHours: e.target.value }))
                  }
                  placeholder={`Global default (${globalDurationHours}h)`}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editingDetails.isPublished)}
                    onChange={(e) =>
                      setEditingDetails((p) => ({ ...p, isPublished: e.target.checked }))
                    }
                    className="accent-[var(--accent)]"
                  />
                  Published on public website
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDetails(null)}
                className="rounded-full border border-slate-200 dark:border-white/15 px-4 py-1.5 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updateMatchMutation.isPending}
                className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
              >
                {updateMatchMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete Match"
        description={`Delete "${deleteTarget?.strEvent || "this match"}" from the database?`}
        isPending={deleteMatchMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMatchMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
};

export default MatchesPage;
