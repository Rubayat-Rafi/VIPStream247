import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

const SettingsPage = () => {
  const axiosPublic = useAxiosPublic();
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const lightFileInputRef = useRef(null);

  const [brand, setBrand] = useState("VIPStream247");
  const [tagline, setTagline] = useState("VIPStream247 Live Sports");
  const [logoUrl, setLogoUrl] = useState("");
  const [lightLogoUrl, setLightLogoUrl] = useState("");
  const [showBrandText, setShowBrandText] = useState(false);
  const [trialEnabled, setTrialEnabled] = useState(true);
  const [trialDuration, setTrialDuration] = useState(60);
  const [matchDurationHours, setMatchDurationHours] = useState(3);
  const [uploadStatus, setUploadStatus] = useState({ type: "", text: "" });
  const [lightUploadStatus, setLightUploadStatus] = useState({ type: "", text: "" });
  const [saved, setSaved] = useState(false);

  const { data: siteSettings, isLoading: isLoadingSettings } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => (await axiosPublic.get("/site-settings")).data,
  });

  useEffect(() => {
    if (siteSettings) {
      setBrand(siteSettings.brand || "VIPStream247");
      setTagline(siteSettings.tagline || "VIPStream247 Live Sports");
      setLogoUrl(siteSettings.logoUrl || "");
      setLightLogoUrl(siteSettings.lightLogoUrl || "");
      setShowBrandText(Boolean(siteSettings.showBrandText));
      if (siteSettings.trialConfig) {
        setTrialEnabled(Boolean(siteSettings.trialConfig.enabled));
        setTrialDuration(Number(siteSettings.trialConfig.durationSeconds) || 60);
      }
      if (siteSettings.matchDurationHours) {
        setMatchDurationHours(Number(siteSettings.matchDurationHours) || 3);
      }
    }
  }, [siteSettings]);

  const uploadLogoMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: async (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setLogoUrl(url);
        try {
          await axiosSecure.put("/admin/site-settings", { logoUrl: url });
          queryClient.invalidateQueries({ queryKey: ["site-settings"], refetchType: "all" });
          setUploadStatus({
            type: "success",
            text: "Logo uploaded to CDN and published!",
          });
        } catch {
          setUploadStatus({
            type: "success",
            text: "Logo uploaded to CDN! Click Save Settings to publish.",
          });
        }
      }
    },
    onError: (err) => {
      setUploadStatus({
        type: "error",
        text: err?.response?.data?.error || "Failed to upload logo to CDN.",
      });
    },
    onSettled: () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
  });

  const uploadLightLogoMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: async (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setLightLogoUrl(url);
        try {
          await axiosSecure.put("/admin/site-settings", { lightLogoUrl: url });
          queryClient.invalidateQueries({ queryKey: ["site-settings"], refetchType: "all" });
          setLightUploadStatus({
            type: "success",
            text: "Light mode logo uploaded to CDN and published!",
          });
        } catch {
          setLightUploadStatus({
            type: "success",
            text: "Light mode logo uploaded! Click Save Settings to publish.",
          });
        }
      }
    },
    onError: (err) => {
      setLightUploadStatus({
        type: "error",
        text: err?.response?.data?.error || "Failed to upload light mode logo.",
      });
    },
    onSettled: () => {
      if (lightFileInputRef.current) lightFileInputRef.current.value = "";
    },
  });

  const handleLightFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLightUploadStatus({ type: "", text: "" });

    if (file.size > MAX_FILE_BYTES) {
      setLightUploadStatus({ type: "error", text: "Image must be 5 MB or smaller." });
      if (lightFileInputRef.current) lightFileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadLightLogoMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => {
      setLightUploadStatus({ type: "error", text: "Failed to read the selected image file." });
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadStatus({ type: "", text: "" });

    if (file.size > MAX_FILE_BYTES) {
      setUploadStatus({ type: "error", text: "Image must be 5 MB or smaller." });
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadLogoMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => {
      setUploadStatus({ type: "error", text: "Failed to read the selected image file." });
    };
    reader.readAsDataURL(file);
  };

  const updateMutation = useMutation({
    mutationFn: (payload) => axiosSecure.put("/admin/site-settings", payload),
    onSuccess: (res) => {
      const nextTrial = res?.data?.settings?.trialConfig || {
        enabled: trialEnabled,
        durationSeconds: Math.max(5, Math.min(600, Number(trialDuration) || 60)),
      };
      const nextMatchDuration =
        Number(res?.data?.settings?.matchDurationHours) ||
        Math.max(0.5, Math.min(24, Number(matchDurationHours) || 3));
      queryClient.setQueryData(["site-settings"], (old) => ({
        ...old,
        ...(res?.data?.settings || {}),
        brand: brand.trim(),
        tagline: tagline.trim(),
        logoUrl: logoUrl.trim(),
        lightLogoUrl: lightLogoUrl.trim(),
        showBrandText,
        trialConfig: nextTrial,
        matchDurationHours: nextMatchDuration,
      }));
      queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      setSaved(true);
      setUploadStatus({ type: "", text: "" });
      setTimeout(() => setSaved(false), 2500);
    },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Site Settings</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Update global brand name, tagline, and navbar/footer logo stored in MongoDB.
        </p>
      </div>

      {isLoadingSettings ? (
        <div className="max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-5 animate-pulse">
          <div className="space-y-3">
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-9 w-full rounded-xl bg-slate-200 dark:bg-white/10" />
            <div className="h-3 w-20 rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-9 w-full rounded-xl bg-slate-200 dark:bg-white/10" />
          </div>
          <div className="h-16 w-full rounded-xl bg-slate-200 dark:bg-white/10" />
          <div className="h-9 w-32 rounded-full bg-slate-200 dark:bg-white/10" />
        </div>
      ) : (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          updateMutation.mutate({
            brand: brand.trim(),
            tagline: tagline.trim(),
            logoUrl: logoUrl.trim(),
            lightLogoUrl: lightLogoUrl.trim(),
            showBrandText,
            trialConfig: {
              enabled: trialEnabled,
              durationSeconds: Math.max(5, Math.min(600, Number(trialDuration) || 60)),
            },
            matchDurationHours: Math.max(0.5, Math.min(24, Number(matchDurationHours) || 3)),
          });
        }}
        className="max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-5"
      >
        {saved && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
            Settings saved to MongoDB.
          </div>
        )}

        <div className="space-y-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Brand Name</label>
            <input
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Tagline</label>
            <input
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
            />
          </div>
        </div>

        {/* Website Logo Upload Section (Dark & Light Mode) */}
        <div className="space-y-4 border-t border-slate-200 dark:border-white/10 pt-4 text-xs">
          {/* Dark Mode Logo */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700 dark:text-slate-200">
                Dark Mode Logo (Default)
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl("");
                    setUploadStatus({ type: "", text: "" });
                  }}
                  className="text-[11px] font-semibold text-red-400 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-14 min-w-[130px] items-center justify-center rounded-xl border border-white/15 bg-[#0b0f17] px-3">
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={`${brand} dark logo`}
                    className="max-h-10 w-auto max-w-[160px] object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">No dark logo</span>
                )}
              </div>

              <div className="space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadLogoMutation.isPending}
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-full border border-[#16c75a]/50 bg-[#16c75a]/10 hover:bg-[#16c75a]/20 disabled:opacity-60 px-4 py-2 text-xs font-bold text-[#16c75a] cursor-pointer"
                >
                  {uploadLogoMutation.isPending ? "Uploading..." : "Upload Dark Logo"}
                </button>
                <p className="text-[11px] text-slate-400">
                  Shown on dark theme (max 5 MB via CDN).
                </p>
              </div>
            </div>

            {uploadStatus.text && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  uploadStatus.type === "error"
                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                }`}
              >
                {uploadStatus.text}
              </div>
            )}

            <input
              type="url"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="Dark mode logo URL (https://...)"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
            />
          </div>

          {/* Light Mode Logo */}
          <div className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700 dark:text-slate-200">
                Light Mode Logo
              </label>
              {lightLogoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setLightLogoUrl("");
                    setLightUploadStatus({ type: "", text: "" });
                  }}
                  className="text-[11px] font-semibold text-red-400 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-14 min-w-[130px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3">
                {lightLogoUrl ? (
                  <img
                    src={lightLogoUrl}
                    alt={`${brand} light logo`}
                    className="max-h-10 w-auto max-w-[160px] object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-500">No light logo</span>
                )}
              </div>

              <div className="space-y-1.5">
                <input
                  ref={lightFileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleLightFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadLightLogoMutation.isPending}
                  onClick={() => lightFileInputRef.current?.click()}
                  className="rounded-full border border-[#16c75a]/50 bg-[#16c75a]/10 hover:bg-[#16c75a]/20 disabled:opacity-60 px-4 py-2 text-xs font-bold text-[#16c75a] cursor-pointer"
                >
                  {uploadLightLogoMutation.isPending ? "Uploading..." : "Upload Light Logo"}
                </button>
                <p className="text-[11px] text-slate-400">
                  Shown on light theme (falls back to dark logo if empty).
                </p>
              </div>
            </div>

            {lightUploadStatus.text && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs ${
                  lightUploadStatus.type === "error"
                    ? "border-red-500/30 bg-red-500/10 text-red-400"
                    : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                }`}
              >
                {lightUploadStatus.text}
              </div>
            )}

            <input
              type="url"
              value={lightLogoUrl}
              onChange={(e) => setLightLogoUrl(e.target.value)}
              placeholder="Light mode logo URL (https://...)"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 pt-1">
            <span className="block font-semibold text-slate-700 dark:text-slate-200">
              Logo Display Mode
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowBrandText(false)}
                className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  !showBrandText
                    ? "bg-[#16c75a] text-slate-950"
                    : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[#16c75a]"
                }`}
              >
                Logo Only
              </button>
              <button
                type="button"
                onClick={() => setShowBrandText(true)}
                className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                  showBrandText
                    ? "bg-[#16c75a] text-slate-950"
                    : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[#16c75a]"
                }`}
              >
                Logo + Brand Text
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Applies to Navbar, Footer, and Admin Sidebar when a logo image is set.
            </p>
          </div>
        </div>

        {/* Guest Free Trial Section */}
        <div className="space-y-3 border-t border-slate-200 dark:border-white/10 pt-4 text-xs">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            Guest Free Trial (Non-logged-in Visitors)
          </div>
          <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={trialEnabled}
              onChange={(e) => setTrialEnabled(e.target.checked)}
              className="accent-[#16c75a]"
            />
            Enable Free Trial for non-logged-in visitors
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500">Duration:</span>
            {[30, 60].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setTrialDuration(sec)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  Number(trialDuration) === sec
                    ? "bg-[#16c75a] text-slate-950"
                    : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[#16c75a]"
                }`}
              >
                {sec}s
              </button>
            ))}
            <input
              type="number"
              min={5}
              max={600}
              value={trialDuration}
              onChange={(e) => setTrialDuration(e.target.value)}
              className="w-24 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1.5 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
            />
            <span className="text-slate-400">seconds</span>
          </div>
        </div>

        {/* Match Duration Section */}
        <div className="space-y-3 border-t border-slate-200 dark:border-white/10 pt-4 text-xs">
          <div className="font-semibold text-slate-700 dark:text-slate-200">
            Default Match Duration (Hours)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {[2, 3, 4].map((hrs) => (
              <button
                key={hrs}
                type="button"
                onClick={() => setMatchDurationHours(hrs)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                  Number(matchDurationHours) === hrs
                    ? "bg-[#16c75a] text-slate-950"
                    : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[#16c75a]"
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
              value={matchDurationHours}
              onChange={(e) => setMatchDurationHours(e.target.value)}
              className="w-24 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1.5 text-slate-900 dark:text-white focus:border-[#16c75a] focus:outline-none"
            />
            <span className="text-slate-400">hours</span>
          </div>
          <p className="text-[11px] text-slate-400">
            After this duration from kickoff, the match page automatically shows &ldquo;The game is
            over&rdquo; with a greeting message. You can also override it per match in Matches &amp;
            Import.
          </p>
        </div>

        <button
          type="submit"
          disabled={
            updateMutation.isPending ||
            uploadLogoMutation.isPending ||
            uploadLightLogoMutation.isPending
          }
          className="rounded-full bg-[#16c75a] hover:bg-[#19d863] disabled:opacity-60 px-6 py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
        >
          {updateMutation.isPending ? "Saving..." : "Save Settings"}
        </button>
      </form>
      )}
    </div>
  );
};

export default SettingsPage;
