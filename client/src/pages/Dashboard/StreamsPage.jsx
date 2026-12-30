import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import { isMatchFinished } from "../../utils/matchTime";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal/ConfirmDeleteModal";

const EMPTY_SOURCES = [
  { label: "Server 1", url: "" },
  { label: "Server 2", url: "" },
];

const EMPTY_CHANNEL_SOURCES = [{ label: "Server 1", url: "" }];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function toSlug(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getDefaultMatchSlug(match) {
  if (!match) return "";
  const rawSlug = String(match.slug || "");
  if (match.idEvent && rawSlug.endsWith(`-${match.idEvent}`) && match.strEvent) {
    return toSlug(match.strEvent) || rawSlug;
  }
  return rawSlug || toSlug(match.strEvent);
}

function getChannelSources(ch) {
  if (Array.isArray(ch?.sources) && ch.sources.length > 0) {
    return ch.sources
      .filter((s) => s?.url)
      .map((s, idx) => ({
        label: s.label || `Server ${idx + 1}`,
        url: s.url,
      }));
  }
  if (ch?.url) {
    return [{ label: ch.name || "Server 1", url: ch.url }];
  }
  return [];
}

function SearchableDropdown({
  value = "",
  onChange,
  options = [],
  placeholder = "Select an option...",
  searchPlaceholder = "Search...",
  emptyText = "No matching options",
  compact = false,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setQuery("");
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  const selectedOption = options.find((o) => String(o.value) === String(value));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      [o.label, o.sublabel, o.badge, o.keywords]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [options, query]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => {
            if (v) setQuery("");
            return !v;
          });
        }}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] text-left transition-colors hover:border-[var(--accent)]/60 focus:border-[var(--accent)] focus:outline-none cursor-pointer ${
          compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"
        }`}
      >
        <span
          className={`truncate ${
            selectedOption
              ? "text-slate-900 dark:text-white font-medium"
              : "text-slate-400"
          }`}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <svg
          className={`h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform ${
            open ? "rotate-180" : ""
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b26] shadow-2xl">
          <div className="border-b border-slate-200 dark:border-white/10 p-2">
            <div className="relative">
              <svg
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 1010.5 18a7.5 7.5 0 006.15-3.35z"
                />
              </svg>
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0e121a] pl-8 pr-2.5 py-1.5 text-xs text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-white/[0.04]">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">{emptyText}</div>
            ) : (
              filtered.map((opt) => {
                const isSelected = String(opt.value) === String(value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value, opt);
                      setOpen(false);
                      setQuery("");
                    }}
                    className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? "bg-[var(--accent)]/15 text-[var(--accent)] font-semibold"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate">{opt.label}</div>
                      {opt.sublabel && (
                        <div className="truncate text-[10px] text-slate-400">{opt.sublabel}</div>
                      )}
                    </div>
                    {opt.badge && (
                      <span className="shrink-0 rounded-full bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300">
                        {opt.badge}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ServerUrlCombobox({ value = "", onChange, onSelectOption, options = [] }) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
        setSearchTerm(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        setSearchTerm(null);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const filtered = useMemo(() => {
    const q = (searchTerm !== null ? searchTerm : "").trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) =>
      [o.label, o.sublabel, o.badge]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [options, searchTerm]);

  return (
    <div className="relative flex-1 min-w-0" ref={containerRef}>
      <input
        type="text"
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          const val = e.target.value;
          onChange(val);
          setSearchTerm(val);
          setOpen(true);
        }}
        placeholder="Server URL or search existing..."
        className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
      />

      {open && options.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#161b26] shadow-2xl divide-y divide-slate-100 dark:divide-white/[0.04]">
          {filtered.length === 0 ? (
            <div className="px-3 py-3 text-center text-[11px] text-slate-400">
              No matching channels — press Save to use this custom URL
            </div>
          ) : (
            filtered.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onSelectOption(opt);
                  setOpen(false);
                  setSearchTerm(null);
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-white truncate">
                    {opt.label}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">{opt.sublabel}</div>
                </div>
                {opt.badge && (
                  <span className="shrink-0 rounded-full bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300">
                    {opt.badge}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

const StreamsPage = () => {
  const axiosPublic = useAxiosPublic();
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();
  const { matchDurationHours: globalDurationHours } = useSiteSettings();

  const [tab, setTab] = useState("streams");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // Match streams form state
  const [selectedMatchId, setSelectedMatchId] = useState("");
  const [streamSlug, setStreamSlug] = useState("");
  const [durationHours, setDurationHours] = useState("");
  const [streamSources, setStreamSources] = useState(EMPTY_SOURCES);

  // Channels library state
  const [channelForm, setChannelForm] = useState({
    id: null,
    name: "",
    category: "soccer",
    logoUrl: "",
    isHidden: false,
    sources: EMPTY_CHANNEL_SOURCES,
  });
  const [channelsFilter, setChannelsFilter] = useState("");
  const [previewChannel, setPreviewChannel] = useState(null);
  const [deleteChannelTarget, setDeleteChannelTarget] = useState(null);
  const logoFileInputRef = useRef(null);

  useEffect(() => {
    if (!previewChannel) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPreviewChannel(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewChannel]);

  const showToast = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 3000);
  };

  const { data: sports = [] } = useQuery({
    queryKey: ["sports"],
    queryFn: async () => (await axiosPublic.get("/sports")).data?.sports || [],
    staleTime: 5 * 60 * 1000,
  });

  const { data: streams = [] } = useQuery({
    queryKey: ["admin-streams"],
    queryFn: async () => (await axiosSecure.get("/admin/streams")).data?.streams || [],
  });

  const { data: upcomingEvents = [] } = useQuery({
    queryKey: ["admin-matches", "all-for-streams"],
    queryFn: async () => (await axiosSecure.get("/admin/matches")).data?.matches || [],
  });

  const { data: rawChannels = [], isLoading: isLoadingChannels } = useQuery({
    queryKey: ["admin-channels"],
    queryFn: async () => (await axiosSecure.get("/admin/channels")).data?.channels || [],
  });

  const channels = useMemo(
    () => (Array.isArray(rawChannels) ? rawChannels : rawChannels?.channels || []),
    [rawChannels]
  );

  const sportNameBySlug = useMemo(() => {
    const map = new Map([["all", "All Categories"]]);
    for (const s of sports) {
      map.set(s.slug, s.name);
    }
    return map;
  }, [sports]);

  const upsertMutation = useMutation({
    mutationFn: (payload) => axiosSecure.put("/admin/streams", payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin-streams"] });
      queryClient.invalidateQueries({ queryKey: ["admin-matches"] });
      queryClient.invalidateQueries({ queryKey: ["event"] });
      if (res?.data?.matchSlug) {
        setStreamSlug(res.data.matchSlug);
      }
      showToast("success", "Match stream sources saved! You can continue editing or pick another match.");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to save match sources.");
    },
  });

  const uploadLogoMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setChannelForm((p) => ({ ...p, logoUrl: url }));
        showToast("success", "Channel logo uploaded to CDN!");
      }
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to upload logo to CDN.");
    },
    onSettled: () => {
      if (logoFileInputRef.current) logoFileInputRef.current.value = "";
    },
  });

  const handleLogoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      showToast("error", "Logo image must be 5 MB or smaller.");
      if (logoFileInputRef.current) logoFileInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadLogoMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => showToast("error", "Failed to read the selected image file.");
    reader.readAsDataURL(file);
  };

  const createChannelMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/channels", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-channels"] });
      queryClient.invalidateQueries({ queryKey: ["public-channels"] });
      setChannelForm({
        id: null,
        name: "",
        category: sports[0]?.slug || "soccer",
        logoUrl: "",
        isHidden: false,
        sources: EMPTY_CHANNEL_SOURCES,
      });
      showToast("success", "Channel added to library!");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to add channel.");
    },
  });

  const updateChannelMutation = useMutation({
    mutationFn: ({ id, updates }) => axiosSecure.patch(`/admin/channels/${id}`, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-channels"] });
      queryClient.invalidateQueries({ queryKey: ["public-channels"] });
      setChannelForm({
        id: null,
        name: "",
        category: sports[0]?.slug || "soccer",
        logoUrl: "",
        isHidden: false,
        sources: EMPTY_CHANNEL_SOURCES,
      });
      showToast("success", "Channel updated!");
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to update channel.");
    },
  });

  const toggleChannelHiddenMutation = useMutation({
    mutationFn: ({ id, isHidden }) =>
      axiosSecure.patch(`/admin/channels/${id}`, { isHidden }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ["admin-channels"] });
      queryClient.invalidateQueries({ queryKey: ["public-channels"] });
      showToast(
        "success",
        vars.isHidden ? "Channel hidden from users." : "Channel is now visible to users."
      );
    },
    onError: (err) => {
      showToast("error", err?.response?.data?.error || "Failed to update channel visibility.");
    },
  });

  const deleteChannelMutation = useMutation({
    mutationFn: (id) => axiosSecure.delete(`/admin/channels/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-channels"] });
      queryClient.invalidateQueries({ queryKey: ["public-channels"] });
      setDeleteChannelTarget(null);
      showToast("success", "Channel deleted.");
    },
  });

  const activeMatches = useMemo(
    () =>
      upcomingEvents.filter((ev) => !isMatchFinished(ev, now, globalDurationHours)),
    [upcomingEvents, now, globalDurationHours]
  );

  const selectedMatch = useMemo(
    () =>
      activeMatches.find(
        (m) => String(m._id || m.slug) === String(selectedMatchId)
      ) || null,
    [activeMatches, selectedMatchId]
  );

  // Match options for SearchableDropdown (only upcoming/live, excluding ended)
  const matchOptions = useMemo(
    () =>
      activeMatches.map((ev) => {
        const sportLabel = sportNameBySlug.get(ev.sport) || ev.sport;
        const srvCount = Array.isArray(ev.sources)
          ? ev.sources.filter((s) => s?.url).length
          : 0;
        return {
          value: String(ev._id || ev.slug),
          label: ev.strEvent,
          sublabel: `${ev.strLeague} · ${ev.dateEvent}`,
          badge: srvCount > 0 ? `${sportLabel} · ${srvCount} srv` : sportLabel,
          keywords: `${ev.strHomeTeam} ${ev.strAwayTeam} ${ev.slug}`,
        };
      }),
    [activeMatches, sportNameBySlug]
  );

  // Flattened per-server options across all channels in the Channels List
  const channelServerOptions = useMemo(() => {
    const list = [];
    for (const ch of channels) {
      const chSources = getChannelSources(ch);
      for (let i = 0; i < chSources.length; i++) {
        const s = chSources[i];
        const label =
          chSources.length > 1 ? `${ch.name} (${s.label})` : ch.name;
        list.push({
          value: `${ch._id}::${i}`,
          label,
          sublabel: s.url,
          badge: s.label || sportNameBySlug.get(ch.category) || ch.category,
          source: { label, url: s.url },
        });
      }
    }
    return list;
  }, [channels, sportNameBySlug]);

  const filteredChannelsList = useMemo(() => {
    const q = channelsFilter.trim().toLowerCase();
    if (!q) return channels;
    return channels.filter((c) => {
      const urls = getChannelSources(c).map((s) => `${s.label} ${s.url}`).join(" ");
      const catLabel = sportNameBySlug.get(c.category) || c.category;
      return `${c.name} ${catLabel} ${urls}`.toLowerCase().includes(q);
    });
  }, [channels, channelsFilter, sportNameBySlug]);

  const handleSelectMatch = (id) => {
    setSelectedMatchId(id);
    if (!id) {
      setStreamSlug("");
      setDurationHours("");
      setStreamSources(EMPTY_SOURCES);
      return;
    }
    const matchObj = upcomingEvents.find(
      (m) => String(m._id || m.slug) === String(id)
    );
    if (!matchObj) return;

    const defaultSlug = getDefaultMatchSlug(matchObj);
    setStreamSlug(defaultSlug);
    setDurationHours(matchObj.durationHours ? String(matchObj.durationHours) : "");

    const existingStream = streams.find(
      (s) => s.matchSlug === matchObj.slug || s.matchSlug === defaultSlug
    );
    const existingSources =
      Array.isArray(existingStream?.sources) && existingStream.sources.length > 0
        ? existingStream.sources
        : Array.isArray(matchObj?.sources) && matchObj.sources.length > 0
        ? matchObj.sources
        : null;
    if (existingSources) {
      setStreamSources(existingSources.map((s) => ({ label: s.label, url: s.url })));
    } else {
      setStreamSources(EMPTY_SOURCES);
    }
  };

  const handleApplyChannelToEmpty = (channel) => {
    if (!channel) return;
    const chSources = getChannelSources(channel);
    if (chSources.length === 0) return;

    setStreamSources((prev) => {
      const next = [...prev];
      for (const s of chSources) {
        const label =
          chSources.length > 1 ? `${channel.name} - ${s.label}` : channel.name;
        const emptyIdx = next.findIndex((item) => !item.url.trim());
        if (emptyIdx !== -1) {
          next[emptyIdx] = { label, url: s.url };
        } else {
          next.push({ label, url: s.url });
        }
      }
      return next;
    });
    showToast(
      "success",
      `Added ${chSources.length} stream URL${chSources.length === 1 ? "" : "s"} from "${channel.name}".`
    );
  };

  const effectiveChannelCategory =
    channelForm.category === "all" ||
    sports.some((s) => s.slug === channelForm.category)
      ? channelForm.category
      : sports[0]?.slug || "all";

  const handleChannelFormSubmit = (e) => {
    e.preventDefault();
    const validSources = channelForm.sources.filter((s) => s.url.trim());
    if (!channelForm.name.trim() || validSources.length === 0) return;

    const payload = {
      name: channelForm.name.trim(),
      category: effectiveChannelCategory || "all",
      logoUrl: channelForm.logoUrl.trim(),
      isHidden: Boolean(channelForm.isHidden),
      sources: validSources.map((s, idx) => ({
        label: s.label.trim() || `Server ${idx + 1}`,
        url: s.url.trim(),
      })),
    };

    if (channelForm.id) {
      updateChannelMutation.mutate({ id: channelForm.id, updates: payload });
    } else {
      createChannelMutation.mutate(payload);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Stream Embeds &amp; Channels
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Organize channels by sport category with multiple stream URLs, then pick a match and
          attach matching channels or paste URLs directly.
        </p>
      </div>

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
          { id: "streams", label: "Match Streams" },
          { id: "channels", label: `Channels List (${channels.length})` },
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

      {/* TAB 1: MATCH STREAMS */}
      {tab === "streams" && (
        <div className="max-w-2xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const validSources = streamSources.filter((s) => s.url.trim());
              if (!streamSlug.trim() || validSources.length === 0) return;
              upsertMutation.mutate({
                matchId: selectedMatch?._id || null,
                originalSlug: selectedMatch?.slug || null,
                matchSlug: streamSlug.trim(),
                durationHours: durationHours.trim() === "" ? null : Number(durationHours),
                sources: validSources,
              });
            }}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Post Match Stream Sources
              </h2>
              <div className="flex items-center gap-2">
                {(selectedMatchId || streamSlug) && (
                  <button
                    type="button"
                    onClick={() => handleSelectMatch("")}
                    className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-500 hover:text-white cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setStreamSources((prev) => [
                      ...prev,
                      { label: `Server ${prev.length + 1}`, url: "" },
                    ])
                  }
                  className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 cursor-pointer"
                >
                  + Add Server
                </button>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              {/* Quick Pick Match: Search inside Dropdown */}
              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0b0f17] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-slate-700 dark:text-slate-200">
                    Quick Pick Match
                  </label>
                  <span className="text-[10px] text-slate-400">
                    {matchOptions.length} match{matchOptions.length === 1 ? "" : "es"}
                  </span>
                </div>
                <SearchableDropdown
                  value={selectedMatchId}
                  onChange={handleSelectMatch}
                  options={matchOptions}
                  placeholder="Select a match..."
                  searchPlaceholder="Search match by team, league, sport, or date..."
                  emptyText="No matches found"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Match Slug *</label>
                <input
                  required
                  value={streamSlug}
                  onChange={(e) => setStreamSlug(e.target.value)}
                  placeholder="e.g. green-bay-packers-vs-miami-dolphins"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-500">Match Duration (Hours)</label>
                  <span className="text-[10px] text-slate-400">
                    Global default: {globalDurationHours}h
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDurationHours("")}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      durationHours === ""
                        ? "bg-[var(--accent)] text-slate-950"
                        : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]"
                    }`}
                  >
                    Default ({globalDurationHours}h)
                  </button>
                  {[2, 3, 4, 5].map((hrs) => (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => setDurationHours(String(hrs))}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        Number(durationHours) === hrs
                          ? "bg-[var(--accent)] text-slate-950"
                          : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]"
                      }`}
                    >
                      {hrs}h
                    </button>
                  ))}
                  <input
                    type="number"
                    min={0.5}
                    max={24}
                    step={0.5}
                    value={durationHours}
                    onChange={(e) => setDurationHours(e.target.value)}
                    placeholder={`${globalDurationHours}`}
                    className="w-24 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Per-server Inputs (single combined field: type/paste URL or pick from channel list) */}
              <div className="space-y-2.5">
                <label className="block text-slate-500">Server URLs *</label>
                {streamSources.map((src, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0b0f17] p-2.5"
                  >
                    <input
                      value={src.label}
                      onChange={(e) =>
                        setStreamSources((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, label: e.target.value } : item
                          )
                        )
                      }
                      placeholder={`Title (Server ${idx + 1})`}
                      className="w-full sm:w-36 shrink-0 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-3 py-2 text-xs text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                    />

                    <ServerUrlCombobox
                      value={src.url}
                      options={channelServerOptions}
                      onChange={(val) =>
                        setStreamSources((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, url: val } : item
                          )
                        )
                      }
                      onSelectOption={(opt) =>
                        setStreamSources((prev) =>
                          prev.map((item, i) => {
                            if (i !== idx) return item;
                            const hasCustomLabel =
                              item.label &&
                              item.label.trim() &&
                              !/^Server \d+$/i.test(item.label.trim());
                            return {
                              label: hasCustomLabel ? item.label : opt.source.label,
                              url: opt.source.url,
                            };
                          })
                        )
                      }
                    />

                    {streamSources.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setStreamSources((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="shrink-0 rounded-lg border border-red-500/25 px-3 py-2 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        Remove
                      </button>
                    ) : src.url ? (
                      <button
                        type="button"
                        onClick={() =>
                          setStreamSources([{ label: "Server 1", url: "" }])
                        }
                        className="shrink-0 rounded-lg border border-slate-200 dark:border-white/10 px-3 py-2 text-[11px] font-semibold text-slate-400 hover:bg-white/5 cursor-pointer"
                      >
                        Clear
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={upsertMutation.isPending}
              className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
            >
              {upsertMutation.isPending ? "Saving..." : "Save Match Sources"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: REUSABLE CHANNELS LIST (CRUD) */}
      {tab === "channels" && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <form
            onSubmit={handleChannelFormSubmit}
            className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4 text-xs h-fit"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {channelForm.id ? "Edit Channel" : "Add Channel"}
              </h2>
              {channelForm.id && (
                <button
                  type="button"
                  onClick={() =>
                    setChannelForm({
                      id: null,
                      name: "",
                      category: sports[0]?.slug || "soccer",
                      logoUrl: "",
                      isHidden: false,
                      sources: EMPTY_CHANNEL_SOURCES,
                    })
                  }
                  className="text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-500 mb-1">Channel Name *</label>
                <input
                  required
                  value={channelForm.name}
                  onChange={(e) => setChannelForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Sky Sports Main Event"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Category *</label>
                <select
                  value={effectiveChannelCategory}
                  onChange={(e) => setChannelForm((p) => ({ ...p, category: e.target.value }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="all">All Categories</option>
                  {sports.map((s) => (
                    <option key={s.slug} value={s.slug}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Channel Logo (Optional)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={channelForm.logoUrl}
                    onChange={(e) =>
                      setChannelForm((p) => ({ ...p, logoUrl: e.target.value }))
                    }
                    placeholder="https://cdn.../logo.png or upload"
                    className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                  <input
                    ref={logoFileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadLogoMutation.isPending}
                    onClick={() => logoFileInputRef.current?.click()}
                    className="rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-white/5 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {uploadLogoMutation.isPending ? "Uploading..." : "Upload"}
                  </button>
                </div>
                {channelForm.logoUrl && (
                  <div className="mt-2 flex items-center gap-2.5">
                    <img
                      src={channelForm.logoUrl}
                      alt="Logo preview"
                      className="h-9 w-9 rounded-lg object-contain bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/10 p-0.5"
                    />
                    <button
                      type="button"
                      onClick={() => setChannelForm((p) => ({ ...p, logoUrl: "" }))}
                      className="text-[11px] font-semibold text-red-400 hover:underline cursor-pointer"
                    >
                      Remove logo
                    </button>
                  </div>
                )}
              </div>

              <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(channelForm.isHidden)}
                  onChange={(e) =>
                    setChannelForm((p) => ({ ...p, isHidden: e.target.checked }))
                  }
                  className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
                />
                <span>Hide from public Live Channels</span>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-slate-500">Stream URLs *</label>
                  <button
                    type="button"
                    onClick={() =>
                      setChannelForm((p) => ({
                        ...p,
                        sources: [
                          ...p.sources,
                          { label: `Server ${p.sources.length + 1}`, url: "" },
                        ],
                      }))
                    }
                    className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 cursor-pointer"
                  >
                    + Add URL
                  </button>
                </div>

                {channelForm.sources.map((src, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/60 dark:bg-[#0b0f17] p-2.5 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        value={src.label}
                        onChange={(e) =>
                          setChannelForm((p) => ({
                            ...p,
                            sources: p.sources.map((item, i) =>
                              i === idx ? { ...item, label: e.target.value } : item
                            ),
                          }))
                        }
                        placeholder={`Server ${idx + 1}`}
                        className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                      />
                      {channelForm.sources.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setChannelForm((p) => ({
                              ...p,
                              sources: p.sources.filter((_, i) => i !== idx),
                            }))
                          }
                          className="rounded-lg px-2 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <input
                      required={idx === 0}
                      type="url"
                      value={src.url}
                      onChange={(e) =>
                        setChannelForm((p) => ({
                          ...p,
                          sources: p.sources.map((item, i) =>
                            i === idx ? { ...item, url: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="https://embed-player-url..."
                      className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={createChannelMutation.isPending || updateChannelMutation.isPending}
              className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
            >
              {channelForm.id
                ? updateChannelMutation.isPending
                  ? "Updating..."
                  : "Update Channel"
                : createChannelMutation.isPending
                ? "Adding..."
                : "Add Channel"}
            </button>
          </form>

          <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden h-fit">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-xs">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Saved Channels ({filteredChannelsList.length})
              </span>
              <input
                value={channelsFilter}
                onChange={(e) => setChannelsFilter(e.target.value)}
                placeholder="Search channels..."
                className="w-56 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
              {isLoadingChannels ? (
                [1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="flex items-center justify-between gap-3 px-5 py-4 animate-pulse"
                  >
                    <div className="space-y-1.5">
                      <div className="h-4 w-40 rounded bg-slate-200 dark:bg-white/10" />
                      <div className="h-3 w-56 rounded bg-slate-200 dark:bg-white/10" />
                    </div>
                    <div className="flex gap-2">
                      <div className="h-6 w-14 rounded-full bg-slate-200 dark:bg-white/10" />
                      <div className="h-6 w-12 rounded-full bg-slate-200 dark:bg-white/10" />
                    </div>
                  </div>
                ))
              ) : filteredChannelsList.length === 0 ? (
                <p className="p-6 text-xs text-slate-400">
                  {channelsFilter.trim()
                    ? "No channels match your search."
                    : "No channels saved yet. Add your first reusable channel on the left."}
                </p>
              ) : (
                filteredChannelsList.map((ch) => {
                  const chSources = getChannelSources(ch);
                  const catLabel = sportNameBySlug.get(ch.category) || ch.category;
                  return (
                    <div
                      key={ch._id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 text-xs ${
                        ch.isHidden ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {ch.logoUrl ? (
                          <img
                            src={ch.logoUrl}
                            alt={ch.name}
                            loading="lazy"
                            className="h-10 w-10 rounded-lg object-contain bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/10 p-0.5 shrink-0"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/10 text-[11px] font-bold uppercase text-slate-500 dark:text-slate-300">
                            {String(ch.name || "TV").slice(0, 2)}
                          </div>
                        )}
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {ch.name}
                            </span>
                            <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                              {catLabel}
                            </span>
                            <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                              {chSources.length} URL{chSources.length === 1 ? "" : "s"}
                            </span>
                            {ch.isHidden && (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                                Hidden
                              </span>
                            )}
                          </div>
                          <div className="space-y-0.5">
                            {chSources.map((s, i) => (
                              <div
                                key={i}
                                className="text-[11px] text-slate-400 truncate max-w-md"
                              >
                                <span className="font-semibold text-slate-500 dark:text-slate-300">
                                  {s.label}:
                                </span>{" "}
                                {s.url}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {chSources.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewChannel({
                                name: ch.name,
                                category: catLabel,
                                sources: chSources,
                                sourceIdx: 0,
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-3 py-1 text-[11px] font-bold text-sky-400 hover:bg-sky-500/25 cursor-pointer"
                          >
                            <span>&#9654;</span> Play
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            handleApplyChannelToEmpty(ch);
                            setTab("streams");
                          }}
                          className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 cursor-pointer"
                        >
                          Use
                        </button>
                        <button
                          type="button"
                          disabled={toggleChannelHiddenMutation.isPending}
                          onClick={() =>
                            toggleChannelHiddenMutation.mutate({
                              id: ch._id,
                              isHidden: !ch.isHidden,
                            })
                          }
                          className={`rounded-full border px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                            ch.isHidden
                              ? "border-[var(--accent)]/40 text-[var(--accent)] hover:bg-[var(--accent)]/10"
                              : "border-amber-500/30 text-amber-400 hover:bg-amber-500/10"
                          }`}
                        >
                          {ch.isHidden ? "Show" : "Hide"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setChannelForm({
                              id: ch._id,
                              name: ch.name,
                              category: ch.category || "all",
                              logoUrl: ch.logoUrl || "",
                              isHidden: Boolean(ch.isHidden),
                              sources:
                                chSources.length > 0 ? chSources : EMPTY_CHANNEL_SOURCES,
                            })
                          }
                          className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteChannelTarget(ch)}
                          className="rounded-full border border-red-500/30 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Admin Channel Video Preview Modal */}
      {previewChannel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setPreviewChannel(null)}
        >
          <div
            className="w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 px-5 py-3.5">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {previewChannel.name}
                </span>
                {previewChannel.category && (
                  <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                    {previewChannel.category}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewChannel(null)}
                className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-red-400 hover:text-red-400 cursor-pointer"
              >
                Close
              </button>
            </div>

            {previewChannel.sources.length > 1 && (
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-white/10 px-5 py-2.5 bg-slate-50/70 dark:bg-[#0b0f17]">
                <span className="text-[11px] font-semibold text-slate-400">Server:</span>
                {previewChannel.sources.map((src, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      setPreviewChannel((prev) => (prev ? { ...prev, sourceIdx: idx } : prev))
                    }
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      previewChannel.sourceIdx === idx
                        ? "bg-[var(--accent)] text-slate-950"
                        : "bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-white/20"
                    }`}
                  >
                    {src.label}
                  </button>
                ))}
              </div>
            )}

            <div className="relative aspect-video w-full bg-[#070b12]">
              {(() => {
                const activeSource =
                  previewChannel.sources[previewChannel.sourceIdx] || previewChannel.sources[0];
                const activeUrl = activeSource?.url || "";
                const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(activeUrl);
                return isDirectVideo ? (
                  <video
                    key={activeUrl}
                    src={activeUrl}
                    controls
                    autoPlay
                    playsInline
                    className="h-full w-full"
                  />
                ) : (
                  <iframe
                    key={activeUrl}
                    src={activeUrl}
                    title={previewChannel.name}
                    className="h-full w-full border-0"
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture; accelerometer; clipboard-write; gyroscope"
                    allowFullScreen
                  />
                );
              })()}
            </div>
          </div>
        </div>
      )}
      <ConfirmDeleteModal
        open={Boolean(deleteChannelTarget)}
        title="Delete Channel"
        description={`Delete channel "${deleteChannelTarget?.name || ""}"?`}
        isPending={deleteChannelMutation.isPending}
        onCancel={() => setDeleteChannelTarget(null)}
        onConfirm={() =>
          deleteChannelTarget && deleteChannelMutation.mutate(deleteChannelTarget._id)
        }
      />
    </div>
  );
};

export default StreamsPage;
