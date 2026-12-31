import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import Container from "../../components/container/Container";
import { useApp } from "../../context/AppContext";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { usePresenceHeartbeat } from "../../hooks/usePresenceHeartbeat";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useSiteSettings } from "../../hooks/useSiteSettings";

function ChannelLogo({ logoUrl, name, sizeClass = "h-7 w-7", textClass = "text-[9px]" }) {
  const [failed, setFailed] = useState(false);
  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${sizeClass} object-contain p-0.5 shrink-0`}
      />
    );
  }
  return (
    <div
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/10 ${textClass} font-bold uppercase text-slate-500 dark:text-slate-300`}
    >
      {String(name || "TV").slice(0, 2)}
    </div>
  );
}

const ChannelsPage = () => {
  const { user, authLoading } = useApp();
  const axiosPublic = useAxiosPublic();
  const axiosSecure = useAxiosSecure();
  const { brand } = useSiteSettings();
  const [searchParams, setSearchParams] = useSearchParams();

  usePageMeta({
    title: `Live TV Channels — ${brand}`,
    description: `Watch 24/7 live sports and TV channels on ${brand}.`,
  });

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [serverIdx, setServerIdx] = useState(0);

  const { data: sports = [] } = useQuery({
    queryKey: ["sports"],
    queryFn: async () => (await axiosPublic.get("/sports")).data?.sports || [],
    staleTime: 5 * 60 * 1000,
  });

  const { data: channels = [], isLoading: isLoadingList } = useQuery({
    queryKey: ["public-channels"],
    queryFn: async () => (await axiosPublic.get("/channels")).data?.channels || [],
  });

  const sportNameBySlug = useMemo(() => {
    const map = new Map([["all", "All"]]);
    for (const s of sports) {
      map.set(s.slug, s.name);
    }
    return map;
  }, [sports]);

  const filteredChannels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return channels.filter((ch) => {
      if (selectedCategory !== "all" && ch.category !== selectedCategory) return false;
      if (!q) return true;
      const catName = sportNameBySlug.get(ch.category) || ch.category;
      return `${ch.name} ${catName}`.toLowerCase().includes(q);
    });
  }, [channels, selectedCategory, search, sportNameBySlug]);

  const requestedParam = (searchParams.get("channel") || "").trim();
  const activeChannelMeta =
    filteredChannels.find(
      (c) => c.slug === requestedParam || String(c._id) === requestedParam
    ) ||
    channels.find(
      (c) => c.slug === requestedParam || String(c._id) === requestedParam
    ) ||
    filteredChannels[0] ||
    null;
  const activeChannelSlug = activeChannelMeta
    ? activeChannelMeta.slug || String(activeChannelMeta._id)
    : "";

  const { data: detailData, isLoading: isLoadingDetail } = useQuery({
    queryKey: [
      "public-channel-detail",
      activeChannelSlug,
      Boolean(user?.id),
      Boolean(user?.hasPass),
    ],
    queryFn: async () => {
      const client = user ? axiosSecure : axiosPublic;
      return (await client.get(`/channels/${activeChannelSlug}`)).data?.channel || null;
    },
    enabled: Boolean(activeChannelSlug) && !authLoading,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const sources = detailData?.sources || [];
  const safeServerIdx = serverIdx < sources.length ? serverIdx : 0;
  const activeSource = sources[safeServerIdx] || null;
  const activeUrl = activeSource?.url || "";
  const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(activeUrl);

  usePresenceHeartbeat({
    matchSlug: activeChannelSlug ? `channel:${activeChannelSlug}` : "",
    matchTitle: activeChannelMeta?.name ? `${activeChannelMeta.name} (Live TV)` : "",
    isWatching: Boolean(activeUrl),
  });

  const handleSelectChannel = (slugOrId) => {
    setServerIdx(0);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("channel", String(slugOrId));
        return next;
      },
      { replace: true }
    );
  };

  return (
    <Container>
      <div className="py-4 sm:py-6 space-y-4">
        {/* Header & Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Live Channels
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
              Select any channel below to start watching live.
            </p>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search channels..."
            className="md:w-60 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-3.5 py-1.5 text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* Category Filter Pills */}
        <div
          onWheel={(e) => {
            if (e.currentTarget.scrollWidth > e.currentTarget.clientWidth && e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
              selectedCategory === "all"
                ? "bg-[var(--accent)] text-slate-950 font-bold"
                : "border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]/60"
            }`}
          >
            All Channels
          </button>
          {sports.map((s) => (
            <button
              key={s.slug}
              type="button"
              onClick={() => setSelectedCategory(s.slug)}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                selectedCategory === s.slug
                  ? "bg-[var(--accent)] text-slate-950 font-bold"
                  : "border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]/60"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>

        {/* Main 2-Column Layout: Player Stage + Channel List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Player Stage */}
          <div className="lg:col-span-2 space-y-3">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#070b12] border border-slate-200 dark:border-white/10 shadow-2xl">
              {isLoadingList || (activeChannelSlug && isLoadingDetail) ? (
                <div className="h-full w-full flex flex-col items-center justify-center gap-3 animate-pulse bg-[#0b101b]">
                  <div className="h-10 w-10 rounded-full bg-white/10" />
                  <div className="h-2.5 w-32 rounded bg-white/10" />
                </div>
              ) : !activeChannelMeta ? (
                <div className="h-full w-full flex items-center justify-center text-xs text-slate-400 px-4 text-center">
                  No channels available right now.
                </div>
              ) : detailData?.locked ? (
                <div className="h-full w-full flex flex-col items-center justify-center gap-3 px-6 text-center bg-gradient-to-b from-[#0d1422] to-[#070b12]">
                  <div className="rounded-full bg-[var(--accent)]/15 border border-[var(--accent)]/30 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    Premium Channel
                  </div>
                  <h2 className="text-base sm:text-lg font-extrabold text-white">
                    {detailData.name}
                  </h2>
                  <p className="max-w-md text-xs text-slate-300">
                    {user
                      ? "Your account needs an active pass to watch live TV channels."
                      : "Sign in or get a pass to watch 24/7 live channels in HD."}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <Link
                      to="/price"
                      className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2 text-[11px] font-bold text-slate-950 transition-colors"
                    >
                      Get a Pass
                    </Link>
                    {!user && (
                      <Link
                        to={`/auth/login?next=${encodeURIComponent(
                          `/channels?channel=${activeChannelSlug}`
                        )}`}
                        className="rounded-full border border-white/20 hover:border-white/40 px-4 py-2 text-[11px] font-semibold text-white transition-colors"
                      >
                        Sign in
                      </Link>
                    )}
                  </div>
                </div>
              ) : activeUrl ? (
                isDirectVideo ? (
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
                    title={detailData?.name || "Live Channel"}
                    loading="eager"
                    className="h-full w-full border-0"
                    allow="autoplay; fullscreen; encrypted-media; picture-in-picture; accelerometer; clipboard-write; gyroscope"
                    allowFullScreen
                  />
                )
              ) : (
                <div className="h-full w-full flex items-center justify-center text-xs text-slate-400">
                  No stream URL available for this channel.
                </div>
              )}
            </div>

            {/* Active Channel Info & Server Switcher */}
            {activeChannelMeta && (
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <ChannelLogo
                    key={detailData?.logoUrl || activeChannelMeta.logoUrl || activeChannelMeta._id}
                    logoUrl={detailData?.logoUrl || activeChannelMeta.logoUrl}
                    name={activeChannelMeta.name}
                    sizeClass="h-8 w-8"
                    textClass="text-[10px]"
                  />
                  <span className="h-2 w-2 rounded-full bg-[var(--accent)] animate-pulse shrink-0" />
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    {activeChannelMeta.name}
                  </span>
                  <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                    {sportNameBySlug.get(activeChannelMeta.category) || activeChannelMeta.category}
                  </span>
                </div>

                {!detailData?.locked && sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sources.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setServerIdx(idx)}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                          safeServerIdx === idx
                            ? "bg-[var(--accent)] text-slate-950"
                            : "border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-[var(--accent)]"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Channel List */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden h-fit">
            <div className="border-b border-slate-200 dark:border-white/10 px-4 py-2.5 text-xs font-bold text-slate-900 dark:text-white">
              Channels ({filteredChannels.length})
            </div>

            <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-200 dark:divide-white/[0.06]">
              {isLoadingList ? (
                [1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 animate-pulse"
                  >
                    <div className="space-y-1">
                      <div className="h-3 w-28 rounded bg-slate-200 dark:bg-white/10" />
                      <div className="h-2.5 w-16 rounded bg-slate-200 dark:bg-white/10" />
                    </div>
                    <div className="h-5 w-14 rounded-full bg-slate-200 dark:bg-white/10" />
                  </div>
                ))
              ) : filteredChannels.length === 0 ? (
                <div className="p-5 text-center text-[11px] text-slate-400">
                  No channels match your filter.
                </div>
              ) : (
                filteredChannels.map((ch) => {
                  const chSlug = ch.slug || String(ch._id);
                  const isActive = chSlug === activeChannelSlug;
                  const catLabel = sportNameBySlug.get(ch.category) || ch.category;
                  return (
                    <div
                      key={ch._id}
                      onClick={() => handleSelectChannel(chSlug)}
                      className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        isActive
                          ? "bg-[var(--accent)]/12"
                          : "hover:bg-slate-50 dark:hover:bg-white/[0.03]"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ChannelLogo
                          logoUrl={ch.logoUrl}
                          name={ch.name}
                          sizeClass="h-7 w-7"
                          textClass="text-[9px]"
                        />
                        <div className="min-w-0">
                          <div
                            className={`text-[11px] font-semibold truncate ${
                              isActive
                                ? "text-[var(--accent)]"
                                : "text-slate-800 dark:text-slate-100"
                            }`}
                          >
                            {ch.name}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate">
                            {catLabel}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectChannel(chSlug);
                        }}
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                          isActive
                            ? "bg-[var(--accent)] text-slate-950"
                            : "border border-[var(--accent)]/40 text-[var(--accent)] hover:bg-[var(--accent)]/15"
                        }`}
                      >
                        {isActive ? "Watching" : "Watch"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </Container>
  );
};

export default ChannelsPage;
