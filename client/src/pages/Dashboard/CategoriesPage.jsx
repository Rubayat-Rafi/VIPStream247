import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal/ConfirmDeleteModal";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

const CategoriesPage = () => {
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const bannerFileInputRef = useRef(null);
  const homeFileInputRef = useRef(null);
  const homeBannerFileInputRef = useRef(null);
  const {
    homeIcon: savedHomeIcon,
    homeImageUrl: savedHomeImageUrl,
    homeBannerUrl: savedHomeBannerUrl,
  } = useSiteSettings();
  const [homeDraft, setHomeDraft] = useState(null);
  const homeForm = homeDraft || {
    homeIcon: savedHomeIcon || "🏠",
    homeImageUrl: savedHomeImageUrl || "",
    homeBannerUrl: savedHomeBannerUrl || "",
  };

  const [editingId, setEditingId] = useState(null);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDbSport, setCatDbSport] = useState("");
  const [catIcon, setCatIcon] = useState("🏆");
  const [catImageUrl, setCatImageUrl] = useState("");
  const [catBannerUrl, setCatBannerUrl] = useState("");
  const [catPrimary, setCatPrimary] = useState(true);
  const [catHidden, setCatHidden] = useState(false);
  const [catSearch, setCatSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const showNotice = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback({ type: "", text: "" }), 3500);
  };

  const resetForm = () => {
    setEditingId(null);
    setCatName("");
    setCatSlug("");
    setCatDbSport("");
    setCatIcon("🏆");
    setCatImageUrl("");
    setCatBannerUrl("");
    setCatPrimary(true);
    setCatHidden(false);
  };

  const { data: sports = [], isLoading: isLoadingSports } = useQuery({
    queryKey: ["admin-sports"],
    queryFn: async () => (await axiosSecure.get("/admin/sports")).data?.sports || [],
  });

  const invalidateSports = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-sports"] });
    queryClient.invalidateQueries({ queryKey: ["sports"] });
  };

  const uploadHomeImageMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setHomeDraft((prev) => ({
          ...(prev || homeForm),
          homeImageUrl: url,
        }));
        showNotice("success", "Home icon image uploaded to CDN! Click Save Home Icon to publish.");
      }
    },
    onError: (err) => {
      showNotice("error", err?.response?.data?.error || "Failed to upload Home icon image.");
    },
    onSettled: () => {
      if (homeFileInputRef.current) homeFileInputRef.current.value = "";
    },
  });

  const uploadHomeBannerMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setHomeDraft((prev) => ({
          ...(prev || homeForm),
          homeBannerUrl: url,
        }));
        showNotice("success", "Home banner uploaded to CDN! Click Save Home Settings to publish.");
      }
    },
    onError: (err) => {
      showNotice("error", err?.response?.data?.error || "Failed to upload Home banner.");
    },
    onSettled: () => {
      if (homeBannerFileInputRef.current) homeBannerFileInputRef.current.value = "";
    },
  });

  const saveHomeIconMutation = useMutation({
    mutationFn: (payload) => axiosSecure.put("/admin/site-settings", payload),
    onSuccess: (res) => {
      const updated = res?.data?.settings;
      if (updated) {
        queryClient.setQueryData(["site-settings"], (old) =>
          old
            ? {
                ...old,
                homeIcon: updated.homeIcon || "🏠",
                homeImageUrl: updated.homeImageUrl || "",
                homeBannerUrl: updated.homeBannerUrl || "",
              }
            : old
        );
      }
      queryClient.invalidateQueries({ queryKey: ["site-settings"], refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: ["admin-site-settings"], refetchType: "all" });
      setHomeDraft(null);
      showNotice("success", "Home tab settings updated!");
    },
    onError: (err) => {
      showNotice("error", err?.response?.data?.error || "Failed to update Home tab settings.");
    },
  });

  const handleHomeBannerFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      showNotice("error", "Banner image must be 5 MB or smaller.");
      if (homeBannerFileInputRef.current) homeBannerFileInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadHomeBannerMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => showNotice("error", "Failed to read the selected banner file.");
    reader.readAsDataURL(file);
  };

  const handleHomeFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      showNotice("error", "Image must be 5 MB or smaller.");
      if (homeFileInputRef.current) homeFileInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadHomeImageMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => showNotice("error", "Failed to read the selected image file.");
    reader.readAsDataURL(file);
  };

  const uploadImageMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setCatImageUrl(url);
        showNotice("success", "Category image uploaded to CDN!");
      }
    },
    onError: (err) => {
      showNotice("error", err?.response?.data?.error || "Failed to upload image to CDN.");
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
        uploadImageMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => showNotice("error", "Failed to read the selected image file.");
    reader.readAsDataURL(file);
  };

  const createMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/sports", payload),
    onSuccess: () => {
      invalidateSports();
      resetForm();
      showNotice("success", "Category created!");
    },
    onError: (err) => showNotice("error", err?.response?.data?.error || "Failed to create category."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }) => axiosSecure.put(`/admin/sports/${id}`, payload),
    onSuccess: () => {
      invalidateSports();
      resetForm();
      showNotice("success", "Category updated!");
    },
    onError: (err) => showNotice("error", err?.response?.data?.error || "Failed to update category."),
  });

  const toggleFieldMutation = useMutation({
    mutationFn: ({ id, updates }) => axiosSecure.put(`/admin/sports/${id}`, updates),
    onSuccess: () => invalidateSports(),
    onError: (err) => showNotice("error", err?.response?.data?.error || "Failed to update category."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => axiosSecure.delete(`/admin/sports/${id}`),
    onSuccess: () => {
      invalidateSports();
      if (editingId) resetForm();
      setDeleteTarget(null);
      showNotice("success", "Category deleted.");
    },
    onError: (err) => showNotice("error", err?.response?.data?.error || "Failed to delete category."),
  });

  const uploadBannerMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setCatBannerUrl(url);
        showNotice("success", "Category banner uploaded to CDN!");
      }
    },
    onError: (err) => {
      showNotice("error", err?.response?.data?.error || "Failed to upload banner to CDN.");
    },
    onSettled: () => {
      if (bannerFileInputRef.current) bannerFileInputRef.current.value = "";
    },
  });

  const handleBannerFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      showNotice("error", "Banner image must be 5 MB or smaller.");
      if (bannerFileInputRef.current) bannerFileInputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadBannerMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => showNotice("error", "Failed to read the selected banner file.");
    reader.readAsDataURL(file);
  };

  const handleEdit = (s) => {
    setEditingId(s._id);
    setCatName(s.name || "");
    setCatSlug(s.slug || "");
    setCatDbSport(s.dbSport || "");
    setCatIcon(s.icon || "🏆");
    setCatImageUrl(s.imageUrl || "");
    setCatBannerUrl(s.bannerUrl || "");
    setCatPrimary(s.primary !== false);
    setCatHidden(Boolean(s.isHidden));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      name: catName,
      slug: catSlug || undefined,
      dbSport: catDbSport || catName,
      icon: catIcon,
      imageUrl: catImageUrl,
      bannerUrl: catBannerUrl,
      primary: catPrimary,
      isHidden: catHidden,
    };
    if (editingId) {
      updateMutation.mutate({ id: editingId, payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const filteredSports = sports.filter((s) => {
    if (catFilter === "primary" && s.primary === false) return false;
    if (catFilter === "more" && s.primary !== false) return false;
    if (catFilter === "hidden" && !s.isHidden) return false;
    if (catFilter === "visible" && s.isHidden) return false;
    const q = catSearch.trim().toLowerCase();
    if (!q) return true;
    return [s.name, s.slug, s.dbSport]
      .filter(Boolean)
      .some((v) => String(v).toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Categories (Sports)</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Create, edit, hide/show sports categories and upload category images to your CDN.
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

      {/* Home Tab Icon & Banner */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          saveHomeIconMutation.mutate({
            homeIcon: String(homeForm.homeIcon || "").trim() || "🏠",
            homeImageUrl: String(homeForm.homeImageUrl || "").trim(),
            homeBannerUrl: String(homeForm.homeBannerUrl || "").trim(),
          });
        }}
        className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] text-lg">
              {homeForm.homeImageUrl ? (
                <img
                  key={homeForm.homeImageUrl}
                  src={homeForm.homeImageUrl}
                  alt="Home"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                  className="h-6 w-6 object-contain"
                />
              ) : (
                homeForm.homeIcon || "🏠"
              )}
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Home Tab Icon &amp; Banner
              </h2>
              <p className="text-[11px] text-slate-400">
                Customize the icon and hero banner image for the Home (All Sports) tab.
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={
              saveHomeIconMutation.isPending ||
              uploadHomeImageMutation.isPending ||
              uploadHomeBannerMutation.isPending
            }
            className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 px-4 py-2 text-xs font-bold text-slate-950 cursor-pointer shrink-0"
          >
            {saveHomeIconMutation.isPending ? "Saving..." : "Save Home Settings"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-500 mb-1">Emoji / Icon Fallback</label>
            <input
              value={homeForm.homeIcon}
              onChange={(e) =>
                setHomeDraft((prev) => ({
                  ...(prev || homeForm),
                  homeIcon: e.target.value,
                }))
              }
              placeholder="🏠"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-slate-500 mb-1">Icon Image URL (Optional CDN)</label>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={homeForm.homeImageUrl}
                onChange={(e) =>
                  setHomeDraft((prev) => ({
                    ...(prev || homeForm),
                    homeImageUrl: e.target.value,
                  }))
                }
                placeholder="https://cdn.../home.png or upload"
                className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
              <input
                ref={homeFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleHomeFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadHomeImageMutation.isPending}
                onClick={() => homeFileInputRef.current?.click()}
                className="rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-white/5 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer shrink-0 disabled:opacity-50"
              >
                {uploadHomeImageMutation.isPending ? "Uploading..." : "Upload"}
              </button>
              {homeForm.homeImageUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setHomeDraft((prev) => ({
                      ...(prev || homeForm),
                      homeImageUrl: "",
                    }))
                  }
                  className="rounded-xl border border-red-500/30 px-2.5 py-2 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-slate-500 mb-1">Home Hero Banner URL (Optional CDN)</label>
            <div className="flex items-center gap-2">
              {homeForm.homeBannerUrl && (
                <img
                  key={homeForm.homeBannerUrl}
                  src={homeForm.homeBannerUrl}
                  alt="Home banner preview"
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                  className="h-9 w-16 rounded-lg object-cover border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] shrink-0"
                />
              )}
              <input
                type="url"
                value={homeForm.homeBannerUrl}
                onChange={(e) =>
                  setHomeDraft((prev) => ({
                    ...(prev || homeForm),
                    homeBannerUrl: e.target.value,
                  }))
                }
                placeholder="https://cdn.../home-banner.jpg (uses default banner if empty)"
                className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
              <input
                ref={homeBannerFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={handleHomeBannerFileChange}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadHomeBannerMutation.isPending}
                onClick={() => homeBannerFileInputRef.current?.click()}
                className="rounded-xl border border-slate-200 dark:border-white/15 bg-slate-100 dark:bg-white/5 px-3 py-2 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer shrink-0 disabled:opacity-50"
              >
                {uploadHomeBannerMutation.isPending ? "Uploading..." : "Upload"}
              </button>
              {homeForm.homeBannerUrl && (
                <button
                  type="button"
                  onClick={() =>
                    setHomeDraft((prev) => ({
                      ...(prev || homeForm),
                      homeBannerUrl: "",
                    }))
                  }
                  className="rounded-xl border border-red-500/30 px-2.5 py-2 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4 h-fit"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {editingId ? "Edit Category" : "Create Category"}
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
              <label className="block text-slate-500 mb-1">Display Name *</label>
              <input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g. Cricket"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">URL Slug (optional)</label>
              <input
                value={catSlug}
                onChange={(e) => setCatSlug(e.target.value)}
                placeholder="e.g. cricket"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">TheSportsDB Sport Name</label>
              <input
                value={catDbSport}
                onChange={(e) => setCatDbSport(e.target.value)}
                placeholder="e.g. Cricket"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-500">Category Image URL (CDN)</label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadImageMutation.isPending}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 disabled:opacity-60 cursor-pointer"
                >
                  {uploadImageMutation.isPending ? "Uploading..." : "Upload to CDN"}
                </button>
              </div>
              <div className="flex items-center gap-2">
                {catImageUrl && (
                  <img
                    src={catImageUrl}
                    alt="Category preview"
                    className="h-8 w-8 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] object-contain p-0.5 shrink-0"
                  />
                )}
                <input
                  value={catImageUrl}
                  onChange={(e) => setCatImageUrl(e.target.value)}
                  placeholder="https://... (overrides emoji)"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-500">Category Banner URL (CDN)</label>
                <input
                  ref={bannerFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleBannerFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadBannerMutation.isPending}
                  onClick={() => bannerFileInputRef.current?.click()}
                  className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/25 disabled:opacity-60 cursor-pointer"
                >
                  {uploadBannerMutation.isPending ? "Uploading..." : "Upload to CDN"}
                </button>
              </div>
              <div className="flex items-center gap-2">
                {catBannerUrl && (
                  <img
                    src={catBannerUrl}
                    alt="Banner preview"
                    onError={(e) => {
                      e.currentTarget.style.display = "none";
                    }}
                    className="h-8 w-14 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] object-cover shrink-0"
                  />
                )}
                <input
                  value={catBannerUrl}
                  onChange={(e) => setCatBannerUrl(e.target.value)}
                  placeholder="https://... (optional; uses default banner if empty)"
                  className="flex-1 min-w-0 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
                {catBannerUrl && (
                  <button
                    type="button"
                    onClick={() => setCatBannerUrl("")}
                    className="rounded-xl border border-red-500/30 px-2 py-2 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer shrink-0"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Icon (Emoji)</label>
                <input
                  value={catIcon}
                  onChange={(e) => setCatIcon(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catPrimary}
                    onChange={(e) => setCatPrimary(e.target.checked)}
                    className="accent-[var(--accent)]"
                  />
                  Primary
                </label>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catHidden}
                    onChange={(e) => setCatHidden(e.target.checked)}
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
            {isSaving ? "Saving..." : editingId ? "Update Category" : "Add Category"}
          </button>
        </form>

        <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-sm font-bold text-slate-900 dark:text-white">
            <span>All Categories ({filteredSports.length})</span>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Search categories..."
                className="w-44 rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-xs font-normal text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="rounded-full border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1 text-xs font-medium text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              >
                <option value="all">All</option>
                <option value="primary">Primary Navbar</option>
                <option value="more">In More</option>
                <option value="visible">Visible</option>
                <option value="hidden">Hidden</option>
              </select>
            </div>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {isLoadingSports
              ? [1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className="flex items-center justify-between gap-3 px-5 py-3.5 animate-pulse"
                  >
                    <div className="flex items-center gap-3">
                      <div className="h-6 w-6 rounded bg-slate-200 dark:bg-white/10" />
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-white/10" />
                        <div className="h-2.5 w-40 rounded bg-slate-200 dark:bg-white/10" />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <div className="h-6 w-14 rounded-full bg-slate-200 dark:bg-white/10" />
                      <div className="h-6 w-12 rounded-full bg-slate-200 dark:bg-white/10" />
                    </div>
                  </div>
                ))
              : filteredSports.length === 0 ? (
                  <p className="p-6 text-xs text-slate-400">
                    No categories match your current search or filter.
                  </p>
                ) : (
                  filteredSports.map((s) => (
              <div
                key={s._id || s.slug}
                className={`flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs ${
                  s.isHidden ? "opacity-60" : ""
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {s.imageUrl ? (
                    <img
                      src={s.imageUrl}
                      alt={s.name}
                      className="h-6 w-6 rounded object-contain shrink-0"
                    />
                  ) : (
                    <span className="text-lg">{s.icon || "🏆"}</span>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-white truncate">
                        {s.name}
                      </span>
                      {s.isHidden && (
                        <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                          Hidden
                        </span>
                      )}
                      {s.bannerUrl && (
                        <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-400">
                          Banner
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      /cate/{s.slug} · API: {s.dbSport}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      toggleFieldMutation.mutate({
                        id: s._id,
                        updates: { primary: s.primary === false },
                      })
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      s.primary !== false
                        ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                        : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-300"
                    }`}
                  >
                    {s.primary !== false ? "Primary" : "In More"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      toggleFieldMutation.mutate({
                        id: s._id,
                        updates: { isHidden: !s.isHidden },
                      })
                    }
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                      s.isHidden
                        ? "bg-amber-500/15 text-amber-400 hover:bg-amber-500/25"
                        : "bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-white/20"
                    }`}
                  >
                    {s.isHidden ? "Show" : "Hide"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEdit(s)}
                    className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(s)}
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
        title="Delete Category"
        description={`Delete category "${deleteTarget?.name || ""}"?`}
        isPending={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget._id)}
      />
    </div>
  );
};

export default CategoriesPage;
