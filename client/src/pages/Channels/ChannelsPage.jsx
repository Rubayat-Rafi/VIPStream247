import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import Container from "../../components/container/Container";
import { useApp } from "../../context/AppContext";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { usePageMeta } from "../../hooks/usePageMeta";
import { useSiteSettings } from "../../hooks/useSiteSettings";

const ChannelsPage = () => {
  const { user } = useApp();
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

  const requestedId = searchParams.get("channel") || "";
  const activeChannelMeta =
    filteredChannels.find((c) => String(c._id) === requestedId) ||
    channels.find((c) => String(c._id) === requestedId) ||
    filteredChannels[0] ||
    null;
  const activeChannelId = activeChannelMeta?._id ? String(activeChannelMeta._id) : "";

  const { data: detailData, isLoading: isLoadingDetail } = useQuery({
    queryKey: ["public-channel-detail", activeChannelId, Boolean(user?.id), Boolean(user?.hasPass)],
    queryFn: async () => {
      const client = user ? axiosSecure : axiosPublic;
      return (await client.get(`/channels/${activeChannelId}`)).data?.channel || null;
    },
    enabled: Boolean(activeChannelId),
  });

  const sources = detailData?.sources || [];
  const safeServerIdx = serverIdx < sources.length ? serverIdx : 0;
  const activeSource = sources[safeServerIdx] || null;
  const activeUrl = activeSource?.url || "";
  const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(activeUrl);

  const handleSelectChannel = (id) => {
    setServerIdx(0);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("channel", String(id));
        return next;
      },
      { replace: true }
    );
  };

  return (
    <Container>
      <div className="py-6 sm:py-8 space-y-6">
        {/* Header & Search */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
              Live Channels
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Select any channel below to start watching live.
            </p>
          </div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search channels..."
            className="md:w-64 rounded-full border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-4 py-2 text-xs text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          />
        </div>

        {/* Category Filter Pills */}
        <div
          onWheel={(e) => {
            if (e.currentTarget.scrollWidth > e.currentTarget.clientWidth && e.deltaY !== 0) {
              e.currentTarget.scrollLeft += e.deltaY;
            }
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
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
              className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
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
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Player Stage */}
          <div className="lg:col-span-2 space-y-4">
            <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[#070b12] border border-slate-200 dark:border-white/10 shadow-2xl">
              {isLoadingList || (activeChannelId && isLoadingDetail) ? (
                <div className="h-full w-full flex flex-col items-center justify-center gap-3 animate-pulse bg-[#0b101b]">
                  <div className="h-12 w-12 rounded-full bg-white/10" />
                  <div className="h-3 w-36 rounded bg-white/10" />
                </div>
              ) : !activeChannelMeta ? (
                <div className="h-full w-full flex items-center justify-center text-xs text-slate-400 px-4 text-center">
                  No channels available right now.
                </div>
              ) : detailData?.locked ? (
                <div className="h-full w-full flex flex-col items-center justify-center gap-4 px-6 text-center bg-gradient-to-b from-[#0d1422] to-[#070b12]">
                  <div className="rounded-full bg-[var(--accent)]/15 border border-[var(--accent)]/30 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    Premium Channel
                  </div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-white">
                    {detailData.name}
                  </h2>
                  <p className="max-w-md text-xs sm:text-sm text-slate-300">
                    {user
                      ? "Your account needs an active pass to watch live TV channels."
                      : "Sign in or get a pass to watch 24/7 live channels in HD."}
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <Link
                      to="/price"
                      className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-6 py-2.5 text-xs font-bold text-slate-950 transition-colors"
                    >
                      Get a Pass
                    </Link>
                    {!user && (
                      <Link
                        to={`/auth/login?next=${encodeURIComponent(
                          `/channels?channel=${activeChannelId}`
                        )}`}
                        className="rounded-full border border-white/20 hover:border-white/40 px-5 py-2.5 text-xs font-semibold text-white transition-colors"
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
              <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)] animate-pulse shrink-0" />
                  <span className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {activeChannelMeta.name}
                  </span>
                  <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                    {sportNameBySlug.get(activeChannelMeta.category) || activeChannelMeta.category}
                  </span>
                </div>

                {!detailData?.locked && sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    {sources.map((s, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setServerIdx(idx)}
                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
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
            <div className="border-b border-slate-200 dark:border-white/10 px-4 py-3 text-sm font-bold text-slate-900 dark:text-white">
              Channels ({filteredChannels.length})
            </div>

            <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-200 dark:divide-white/[0.06]">
              {isLoadingList ? (
                [1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="flex items-center justify-between gap-3 px-4 py-3 animate-pulse"
                  >
                    <div className="space-y-1.5">
                      <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-white/10" />
                      <div className="h-2.5 w-20 rounded bg-slate-200 dark:bg-white/10" />
                    </div>
                    <div className="h-5 w-14 rounded-full bg-slate-200 dark:bg-white/10" />
                  </div>
                ))
              ) : filteredChannels.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  No channels match your filter.
                </div>
              ) : (
                filteredChannels.map((ch) => {
                  const isActive = String(ch._id) === activeChannelId;
                  const catLabel = sportNameBySlug.get(ch.category) || ch.category;
                  return (
                    <button
                      key={ch._id}
                      type="button"
                      onClick={() => handleSelectChannel(ch._id)}
                      className={`w-full flex items-center justify-between gap-3 px-4 py-3 text-left text-xs transition-colors cursor-pointer ${
                        isActive
                          ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                          : "hover:bg-slate-50 dark:hover:bg-white/[0.03] text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate">{ch.name}</div>
                        <div className="text-[11px] text-slate-400">{catLabel}</div>
                      </div>
                      <span className="shrink-0 rounded-full bg-slate-100 dark:bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300">
                        {ch.serverCount} srv
                      </span>
                    </button>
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
