import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal/ConfirmDeleteModal";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

const LeaguesPage = () => {
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);

  const [filterSport, setFilterSport] = useState("all");
  const [leagueSearch, setLeagueSearch] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState("all");
  const [leagueSport, setLeagueSport] = useState("soccer");
  const [editingId, setEditingId] = useState(null);
  const [leagueName, setLeagueName] = useState("");
  const [leagueCountry, setLeagueCountry] = useState("");
  const [leagueBadge, setLeagueBadge] = useState("");
  const [leagueTopRank, setLeagueTopRank] = useState("");
  const [leagueHidden, setLeagueHidden] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 3500);
  };

  const resetForm = () => {
    setEditingId(null);
    setLeagueName("");
    setLeagueCountry("");
    setLeagueBadge("");
    setLeagueTopRank("");
    setLeagueHidden(false);
  };

  const { data: sports = [] } = useQuery({
    queryKey: ["admin-sports"],
    queryFn: async () => (await axiosSecure.get("/admin/sports")).data?.sports || [],
  });

  const { data: leagueData = { leagues: [] }, isLoading: isLoadingLeagues } = useQuery({
    queryKey: ["admin-leagues", filterSport],
    queryFn: async () =>
      (await axiosSecure.get(`/admin/leagues?sport=${encodeURIComponent(filterSport)}`)).data,
  });

  const invalidateLeagues = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-leagues"] });
    queryClient.invalidateQueries({ queryKey: ["leagues"] });
  };

  const uploadBadgeMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setLeagueBadge(url);
        showNotice("success", "Badge uploaded to CDN!");
      }
    },
    onError: (err) => {
      showNotice("error", err?.response?.data?.error || "Failed to upload badge to CDN.");
    },
    onSettled: () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
  });

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      showNotice("error", "Image must be 5 MB or smaller.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadBadgeMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => showNotice("error", "Failed to read the selected image file.");
    reader.readAsDataURL(file);
  };

  const createMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/leagues", payload),
    onSuccess: () => {
      invalidateLeagues();
      resetForm();
      showNotice("success", "League added!");
    },
    onError: (err) => showNotice("error", err?.response?.data?.error || "Failed to add league."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => axiosSecure.put(`/admin/leagues/${id}`, payload),
    onSuccess: () => {
      invalidateLeagues();
      resetForm();
      showNotice("success", "League updated!");
    },
    onError: (err) => showNotice("error", err?.response?.data?.error || "Failed to update league."),
  });

  const toggleHideMutation = useMutation({
    mutationFn: ({ id, isHidden }) => axiosSecure.patch(`/admin/leagues/${id}`, { isHidden }),
    onSuccess: () => invalidateLeagues(),
    onError: (err) => showNotice("error", err?.response?.data?.error || "Failed to update visibility."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => axiosSecure.delete(`/admin/leagues/${id}`),
    onSuccess: () => {
      invalidateLeagues();
      if (editingId) resetForm();
      setDeleteTarget(null);
      showNotice("success", "League deleted.");
    },
    onError: (err) => showNotice("error", err?.response?.data?.error || "Failed to delete league."),
  });

  const handleEdit = (l) => {
    setEditingId(l._id);
    if (l.sport) setLeagueSport(l.sport);
    setLeagueName(l.name || "");
    setLeagueCountry(l.country || "");
    setLeagueBadge(l.badge || "");
    setLeagueTopRank(l.topRank ? String(l.topRank) : "");
    setLeagueHidden(Boolean(l.isHidden));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      sport: leagueSport,
      name: leagueName,
      country: leagueCountry,
      badge: leagueBadge,
      topRank: leagueTopRank === "" ? null : Number(leagueTopRank),
      isHidden: leagueHidden,
    };
    if (editingId) {
      updateMutation.mutate({ id: editingId, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const filteredLeagues = (leagueData.leagues || []).filter((l) => {
    if (visibilityFilter === "visible" && l.isHidden) return false;
    if (visibilityFilter === "hidden" && !l.isHidden) return false;
    const q = leagueSearch.trim().toLowerCase();
    if (!q) return true;
    return [l.name, l.country, l.sport]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Leagues</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Add, edit, hide/show leagues per sport category and upload league badges to your CDN.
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

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingId ? "Edit League" : "Add League"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Category</label>
              <select
                value={leagueSport}
                onChange={(e) => setLeagueSport(e.target.value)}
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
              <label className="block text-slate-500 mb-1">League Name *</label>
              <input
                required
                value={leagueName}
                onChange={(e) => setLeagueName(e.target.value)}
                placeholder="e.g. UEFA Europa League"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Country</label>
              <input
                value={leagueCountry}
                onChange={(e) => setLeagueCountry(e.target.value)}
                placeholder="e.g. Europe"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-500">Badge URL (CDN)</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadBadgeMutation.isPending}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 disabled:opacity-60 cursor-pointer"
                >
                  {uploadBadgeMutation.isPending ? "Uploading..." : "Upload to CDN"}
                </button>
              </div>
              <div className="flex items-center gap-2">
                {leagueBadge && (
                  <img
                    src={leagueBadge}
                    alt="Badge preview"
                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] object-contain p-0.5 shrink-0"
                  />
                )}
                <input
                  value={leagueBadge}
                  onChange={(e) => setLeagueBadge(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Top Rank (1-10)</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={leagueTopRank}
                  onChange={(e) => setLeagueTopRank(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={leagueHidden}
                    onChange={(e) => setLeagueHidden(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  Hidden
                </label>
              </div>
            </div>
          </div>
          <button
            type="submit"
            disabled={isSaving}
            className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
          >
            {isSaving ? "Saving..." : editingId ? "Update League" : "Add League"}
          </button>
        </form>

        <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-sm font-bold text-slate-900 dark:text-white">
            <span>
              {filterSport === "all" ? "All Leagues" : `Leagues in ${filterSport}`} (
              {filteredLeagues.length})
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={leagueSearch}
                onChange={(e) => setLeagueSearch(e.target.value)}
                placeholder="Search league or country..."
                className="w-44 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-xs font-normal text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
              <select
                value={visibilityFilter}
                onChange={(e) => setVisibilityFilter(e.target.value)}
                className="rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-xs font-medium text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">All Status</option>
                <option value="visible">Visible</option>
                <option value="hidden">Hidden</option>
              </select>
              <select
                value={filterSport}
                onChange={(e) => setFilterSport(e.target.value)}
                className="rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-xs font-medium text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">All Categories</option>
                {sports.map((s) => (
                  <option key={s.slug} value={s.slug}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {isLoadingLeagues
              ? [1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 animate-pulse"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-6 w-6 rounded bg-slate-200 dark:bg-white/10" />
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-36 rounded bg-slate-200 dark:bg-white/10" />
                        <div className="h-2.5 w-24 rounded bg-slate-200 dark:bg-white/10" />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <div className="h-6 w-12 rounded-full bg-slate-200 dark:bg-white/10" />
                      <div className="h-6 w-12 rounded-full bg-slate-200 dark:bg-white/10" />
                    </div>
                  </div>
                ))
              : filteredLeagues.length === 0 ? (
                  <p className="p-6 text-xs text-slate-400">
                    No leagues match your current search or filter.
                  </p>
                ) : (
                  filteredLeagues.map((l) => (
              <div
                key={l._id || l.id}
                className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs ${
                  l.isHidden ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {l.badge && (
                    <img src={l.badge} alt={l.name} className="h-6 w-6 object-contain shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {l.name}
                      </span>
                      {l.isHidden && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                          Hidden
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {filterSport === "all" && l.sport ? `${l.sport} · ` : ""}
                      {l.country} {l.topRank ? `· Top #${l.topRank}` : ""}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      toggleHideMutation.mutate({ id: l._id, isHidden: !l.isHidden })
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      l.isHidden
                        ? "bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"
                        : "bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-white/20"
                    }`}
                  >
                    {l.isHidden ? "Show" : "Hide"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(l)}
                    className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(l)}
                    className="rounded-full border border-red-500/30 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
                ))
              )}
          </div>
        </div>
      </div>
      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete League"
        description={`Delete league "${deleteTarget?.name || ""}"?`}
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
};

export default LeaguesPage;
