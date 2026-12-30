import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";

const MAX_FILE_BYTES = 5 * 1024 * 1024;

const DEFAULT_THEME_COLORS = {
  accentColor: "#16c75a",
  accentHoverColor: "#19d863",
  darkBgPrimary: "#0b0f17",
  darkBgSurface: "#11151e",
  lightBgPrimary: "#f8fafc",
  lightBgSurface: "#ffffff",
};

const SettingsPage = () => {
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();
  const fileInputRef = useRef(null);
  const lightFileInputRef = useRef(null);
  const faviconInputRef = useRef(null);
  const initializedRef = useRef(false);

  const [brand, setBrand] = useState("ViaPlayCast");
  const [tagline, setTagline] = useState("ViaPlayCast Live Sports");
  const [logoUrl, setLogoUrl] = useState("");
  const [lightLogoUrl, setLightLogoUrl] = useState("");
  const [faviconUrl, setFaviconUrl] = useState("");
  const [showBrandText, setShowBrandText] = useState(false);
  const [trialEnabled, setTrialEnabled] = useState(true);
  const [trialDuration, setTrialDuration] = useState(60);
  const [matchDurationHours, setMatchDurationHours] = useState(3);
  const [themeColors, setThemeColors] = useState(DEFAULT_THEME_COLORS);
  const [allowedOriginsText, setAllowedOriginsText] = useState("");
  const [smtpConfig, setSmtpConfig] = useState({
    brevoApiKey: "",
    siteUrl: "https://viaplaycast.com",
    logoUrl: "",
    senderName: "ViaPlayCast",
    senderEmail: "support@streamhubmedia.com",
    expiryReminderDays: "5,2,1",
  });
  const [showBrevoKey, setShowBrevoKey] = useState(false);
  const [sportsApiConfig, setSportsApiConfig] = useState({
    tier: "free",
    apiKey: "123",
    baseUrl: "https://www.thesportsdb.com/api/v1/json",
  });
  const [showSportsKey, setShowSportsKey] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [testEmailStatus, setTestEmailStatus] = useState({ type: "", text: "" });
  const [uploadStatus, setUploadStatus] = useState({ type: "", text: "" });
  const [lightUploadStatus, setLightUploadStatus] = useState({ type: "", text: "" });
  const [faviconUploadStatus, setFaviconUploadStatus] = useState({ type: "", text: "" });
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  const { data: adminSettingsRes, isLoading: isLoadingSettings } = useQuery({
    queryKey: ["admin-site-settings"],
    queryFn: async () => (await axiosSecure.get("/admin/site-settings")).data,
  });

  const siteSettings = adminSettingsRes?.settings;

  useEffect(() => {
    if (siteSettings && !initializedRef.current) {
      initializedRef.current = true;
      setBrand(siteSettings.brand || "ViaPlayCast");
      setTagline(siteSettings.tagline || "ViaPlayCast Live Sports");
      setLogoUrl(siteSettings.logoUrl || "");
      setLightLogoUrl(siteSettings.lightLogoUrl || "");
      setFaviconUrl(siteSettings.faviconUrl || "");
      setShowBrandText(Boolean(siteSettings.showBrandText));
      if (siteSettings.trialConfig) {
        setTrialEnabled(Boolean(siteSettings.trialConfig.enabled));
        setTrialDuration(Number(siteSettings.trialConfig.durationSeconds) || 60);
      }
      if (siteSettings.matchDurationHours) {
        setMatchDurationHours(Number(siteSettings.matchDurationHours) || 3);
      }
      if (siteSettings.themeColors) {
        setThemeColors({ ...DEFAULT_THEME_COLORS, ...siteSettings.themeColors });
      }
      if (Array.isArray(siteSettings.allowedOrigins)) {
        setAllowedOriginsText(siteSettings.allowedOrigins.join("\n"));
      }
      if (siteSettings.smtpConfig) {
        setSmtpConfig({
          brevoApiKey: siteSettings.smtpConfig.brevoApiKey || "",
          siteUrl: siteSettings.smtpConfig.siteUrl || "https://viaplaycast.com",
          logoUrl: siteSettings.smtpConfig.logoUrl || "",
          senderName: siteSettings.smtpConfig.senderName || "ViaPlayCast",
          senderEmail: siteSettings.smtpConfig.senderEmail || "support@streamhubmedia.com",
          expiryReminderDays: siteSettings.smtpConfig.expiryReminderDays || "5,2,1",
        });
      }
      if (siteSettings.sportsApiConfig) {
        setSportsApiConfig({
          tier: siteSettings.sportsApiConfig.tier === "paid" ? "paid" : "free",
          apiKey: siteSettings.sportsApiConfig.apiKey || "123",
          baseUrl:
            siteSettings.sportsApiConfig.baseUrl ||
            "https://www.thesportsdb.com/api/v1/json",
        });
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
          queryClient.invalidateQueries({ queryKey: ["admin-site-settings"], refetchType: "all" });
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
          queryClient.invalidateQueries({ queryKey: ["admin-site-settings"], refetchType: "all" });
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

  const uploadFaviconMutation = useMutation({
    mutationFn: (payload) => axiosSecure.post("/admin/upload-image", payload),
    onSuccess: async (res) => {
      const url = res?.data?.url || "";
      if (url) {
        setFaviconUrl(url);
        try {
          await axiosSecure.put("/admin/site-settings", { faviconUrl: url });
          queryClient.invalidateQueries({ queryKey: ["site-settings"], refetchType: "all" });
          queryClient.invalidateQueries({ queryKey: ["admin-site-settings"], refetchType: "all" });
          setFaviconUploadStatus({
            type: "success",
            text: "Favicon uploaded to CDN and published!",
          });
        } catch {
          setFaviconUploadStatus({
            type: "success",
            text: "Favicon uploaded! Click Save Settings to publish.",
          });
        }
      }
    },
    onError: (err) => {
      setFaviconUploadStatus({
        type: "error",
        text: err?.response?.data?.error || "Failed to upload favicon.",
      });
    },
    onSettled: () => {
      if (faviconInputRef.current) faviconInputRef.current.value = "";
    },
  });

  const handleFaviconFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFaviconUploadStatus({ type: "", text: "" });

    if (file.size > MAX_FILE_BYTES) {
      setFaviconUploadStatus({ type: "error", text: "Image must be 5 MB or smaller." });
      if (faviconInputRef.current) faviconInputRef.current.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        uploadFaviconMutation.mutate({ dataUrl: reader.result, fileName: file.name });
      }
    };
    reader.onerror = () => {
      setFaviconUploadStatus({ type: "error", text: "Failed to read the selected image file." });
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

  const updateMutation = useMutation({
    mutationFn: (payload) => axiosSecure.put("/admin/site-settings", payload),
    onSuccess: (res) => {
      setSaveError("");
      const savedSettings = res?.data?.settings || {};
      queryClient.setQueryData(["site-settings"], (old) => ({
        ...old,
        ...savedSettings,
        brand: brand.trim(),
        tagline: tagline.trim(),
        logoUrl: logoUrl.trim(),
        lightLogoUrl: lightLogoUrl.trim(),
        faviconUrl: faviconUrl.trim(),
        showBrandText,
        themeColors,
      }));
      queryClient.invalidateQueries({ queryKey: ["site-settings"], refetchType: "all" });
      queryClient.invalidateQueries({ queryKey: ["admin-site-settings"], refetchType: "all" });
      setSaved(true);
      setUploadStatus({ type: "", text: "" });
      setLightUploadStatus({ type: "", text: "" });
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (err) => {
      setSaveError(err?.response?.data?.error || "Failed to save settings.");
    },
  });

  const testSmtpMutation = useMutation({
    mutationFn: (email) => axiosSecure.post("/admin/test-smtp", { email }),
    onSuccess: (res) => {
      setTestEmailStatus({
        type: "success",
        text: res?.data?.message || "Test email sent!",
      });
    },
    onError: (err) => {
      setTestEmailStatus({
        type: "error",
        text: err?.response?.data?.error || "Failed to send test email.",
      });
    },
  });

  const colorFields = [
    { key: "accentColor", label: "Primary Accent" },
    { key: "accentHoverColor", label: "Accent Hover" },
    { key: "darkBgPrimary", label: "Dark Background" },
    { key: "darkBgSurface", label: "Dark Card / Surface" },
    { key: "lightBgPrimary", label: "Light Background" },
    { key: "lightBgSurface", label: "Light Card / Surface" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Site Settings</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Update brand, logos, website colors, CORS allowed origins, and Brevo SMTP settings.
        </p>
      </div>

      {isLoadingSettings ? (
        <div className="max-w-3xl rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-5 animate-pulse">
          <div className="space-y-3">
            <div className="h-3 w-24 rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-9 w-full rounded-xl bg-slate-200 dark:bg-white/10" />
            <div className="h-3 w-20 rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-9 w-full rounded-xl bg-slate-200 dark:bg-white/10" />
          </div>
          <div className="h-24 w-full rounded-xl bg-slate-200 dark:bg-white/10" />
          <div className="h-9 w-32 rounded-full bg-slate-200 dark:bg-white/10" />
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSaveError("");
            updateMutation.mutate({
              brand: brand.trim(),
              tagline: tagline.trim(),
              logoUrl: logoUrl.trim(),
              lightLogoUrl: lightLogoUrl.trim(),
              faviconUrl: faviconUrl.trim(),
              showBrandText,
              trialConfig: {
                enabled: trialEnabled,
                durationSeconds: Math.max(5, Math.min(600, Number(trialDuration) || 60)),
              },
              matchDurationHours: Math.max(
                0.5,
                Math.min(24, Number(matchDurationHours) || 3)
              ),
              themeColors,
              allowedOrigins: allowedOriginsText
                .split(/[\n,]+/)
                .map((s) => s.trim())
                .filter(Boolean),
              smtpConfig,
              sportsApiConfig,
            });
          }}
          className="max-w-3xl space-y-6"
        >
          {saved && (
            <div className="rounded-xl border border-[var(--accent)]/30 bg-[var(--accent)]/10 px-4 py-2.5 text-xs text-[var(--accent)]">
              Settings saved to MongoDB.
            </div>
          )}
          {saveError && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-400">
              {saveError}
            </div>
          )}

          {/* Brand & Logos */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-5 text-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Brand &amp; Logos
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Brand Name</label>
                <input
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Tagline</label>
                <input
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 border-t border-slate-200 dark:border-white/10 pt-4">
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
                <div className="flex items-center gap-3">
                  <div className="flex h-14 min-w-[110px] items-center justify-center rounded-xl border border-white/15 bg-[#0b0f17] px-3">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={`${brand} dark logo`}
                        className="max-h-10 w-auto max-w-[140px] object-contain"
                      />
                    ) : (
                      <span className="text-[11px] text-slate-400">No dark logo</span>
                    )}
                  </div>
                  <div>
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
                      className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 disabled:opacity-60 px-3.5 py-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer"
                    >
                      {uploadLogoMutation.isPending ? "Uploading..." : "Upload Dark Logo"}
                    </button>
                  </div>
                </div>
                {uploadStatus.text && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      uploadStatus.type === "error"
                        ? "border-red-500/30 bg-red-500/10 text-red-400"
                        : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              {/* Light Mode Logo */}
              <div className="space-y-2.5">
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
                <div className="flex items-center gap-3">
                  <div className="flex h-14 min-w-[110px] items-center justify-center rounded-xl border border-slate-300 bg-white px-3">
                    {lightLogoUrl ? (
                      <img
                        src={lightLogoUrl}
                        alt={`${brand} light logo`}
                        className="max-h-10 w-auto max-w-[140px] object-contain"
                      />
                    ) : (
                      <span className="text-[11px] text-slate-500">No light logo</span>
                    )}
                  </div>
                  <div>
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
                      className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 disabled:opacity-60 px-3.5 py-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer"
                    >
                      {uploadLightLogoMutation.isPending ? "Uploading..." : "Upload Light Logo"}
                    </button>
                  </div>
                </div>
                {lightUploadStatus.text && (
                  <div
                    className={`rounded-xl border px-3 py-2 text-xs ${
                      lightUploadStatus.type === "error"
                        ? "border-red-500/30 bg-red-500/10 text-red-400"
                        : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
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
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* Favicon Upload */}
            <div className="space-y-2.5 border-t border-slate-200 dark:border-white/10 pt-4">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700 dark:text-slate-200">
                  Browser Favicon
                </label>
                {faviconUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setFaviconUrl("");
                      setFaviconUploadStatus({ type: "", text: "" });
                    }}
                    className="text-[11px] font-semibold text-red-400 hover:underline cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#0b0f17] p-1.5">
                  {faviconUrl ? (
                    <img
                      src={faviconUrl}
                      alt="Favicon preview"
                      className="h-8 w-8 object-contain"
                    />
                  ) : (
                    <span className="text-[10px] text-slate-400">32x32</span>
                  )}
                </div>
                <div className="space-y-1">
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleFaviconFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadFaviconMutation.isPending}
                    onClick={() => faviconInputRef.current?.click()}
                    className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 disabled:opacity-60 px-3.5 py-1.5 text-xs font-bold text-[var(--accent)] cursor-pointer"
                  >
                    {uploadFaviconMutation.isPending ? "Uploading..." : "Upload Favicon"}
                  </button>
                  <p className="text-[11px] text-slate-400">
                    Updates browser tab icon live (PNG recommended).
                  </p>
                </div>
              </div>
              {faviconUploadStatus.text && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    faviconUploadStatus.type === "error"
                      ? "border-red-500/30 bg-red-500/10 text-red-400"
                      : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
                  }`}
                >
                  {faviconUploadStatus.text}
                </div>
              )}
              <input
                type="url"
                value={faviconUrl}
                onChange={(e) => setFaviconUrl(e.target.value)}
                placeholder="Favicon URL (https://...)"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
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
                      ? "bg-[var(--accent)] text-slate-950"
                      : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]"
                  }`}
                >
                  Logo Only
                </button>
                <button
                  type="button"
                  onClick={() => setShowBrandText(true)}
                  className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                    showBrandText
                      ? "bg-[var(--accent)] text-slate-950"
                      : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]"
                  }`}
                >
                  Logo + Brand Name
                </button>
              </div>
            </div>
          </div>

          {/* Website Theme Colors */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Website Colors
                </h2>
                <p className="text-[11px] text-slate-400">
                  Change accent, background, and surface colors across the entire website.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setThemeColors(DEFAULT_THEME_COLORS)}
                className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[var(--accent)] cursor-pointer"
              >
                Reset Defaults
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {colorFields.map(({ key, label }) => (
                <div
                  key={key}
                  className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] p-3 space-y-1.5"
                >
                  <label className="block font-medium text-slate-600 dark:text-slate-300">
                    {label}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={themeColors[key] || DEFAULT_THEME_COLORS[key]}
                      onChange={(e) =>
                        setThemeColors((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className="h-8 w-10 rounded cursor-pointer border-0 bg-transparent p-0"
                    />
                    <input
                      type="text"
                      value={themeColors[key] || ""}
                      onChange={(e) =>
                        setThemeColors((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-1.5 font-mono text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Guest Preview & Match Duration */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-4 text-xs">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Playback &amp; Guest Preview
            </h2>
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700 dark:text-slate-200">
                Free Guest Preview
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trialEnabled}
                  onChange={(e) => setTrialEnabled(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span className="text-slate-600 dark:text-slate-300">
                  {trialEnabled ? "Enabled" : "Disabled"}
                </span>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[30, 60, 120, 180].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setTrialDuration(sec)}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    Number(trialDuration) === sec
                      ? "bg-[var(--accent)] text-slate-950"
                      : "border border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]"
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
                className="w-24 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
              <span className="text-slate-400">seconds</span>
            </div>

            <div className="border-t border-slate-200 dark:border-white/10 pt-4 space-y-2">
              <label className="block font-semibold text-slate-700 dark:text-slate-200">
                Default Match Stream Duration
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {[2, 3, 4, 5].map((hrs) => (
                  <button
                    key={hrs}
                    type="button"
                    onClick={() => setMatchDurationHours(hrs)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      Number(matchDurationHours) === hrs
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
                  value={matchDurationHours}
                  onChange={(e) => setMatchDurationHours(e.target.value)}
                  className="w-24 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
                <span className="text-slate-400">hours</span>
              </div>
            </div>
          </div>

          {/* Allowed Origins (CORS) */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-3 text-xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Allowed Origins (CORS)
              </h2>
              <p className="text-[11px] text-slate-400">
                One origin URL per line (e.g. <code className="text-slate-300">https://viaplaycast.com</code>). Applies immediately without restarting the server.
              </p>
            </div>
            <textarea
              rows={4}
              value={allowedOriginsText}
              onChange={(e) => setAllowedOriginsText(e.target.value)}
              placeholder={"https://viaplaycast.com\nhttps://www.viaplaycast.com"}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 font-mono text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          {/* Brevo SMTP & Email Settings */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-4 text-xs">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Brevo SMTP &amp; Email Settings
              </h2>
              <p className="text-[11px] text-slate-400">
                Controls subscription confirmation, password reset, and pre-expiry reminder emails.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-slate-500">Brevo API Key</label>
                  <button
                    type="button"
                    onClick={() => setShowBrevoKey((v) => !v)}
                    className="text-[11px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    {showBrevoKey ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  type={showBrevoKey ? "text" : "password"}
                  value={smtpConfig.brevoApiKey}
                  onChange={(e) =>
                    setSmtpConfig((p) => ({ ...p, brevoApiKey: e.target.value }))
                  }
                  placeholder="xkeysib-..."
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 font-mono text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Sender Name</label>
                <input
                  value={smtpConfig.senderName}
                  onChange={(e) =>
                    setSmtpConfig((p) => ({ ...p, senderName: e.target.value }))
                  }
                  placeholder="ViaPlayCast"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Sender Email (Verified)</label>
                <input
                  type="email"
                  value={smtpConfig.senderEmail}
                  onChange={(e) =>
                    setSmtpConfig((p) => ({ ...p, senderEmail: e.target.value }))
                  }
                  placeholder="support@streamhubmedia.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Site URL (Email Links)</label>
                <input
                  type="url"
                  value={smtpConfig.siteUrl}
                  onChange={(e) =>
                    setSmtpConfig((p) => ({ ...p, siteUrl: e.target.value }))
                  }
                  placeholder="https://viaplaycast.com"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Email Logo URL (optional)</label>
                <input
                  type="url"
                  value={smtpConfig.logoUrl}
                  onChange={(e) =>
                    setSmtpConfig((p) => ({ ...p, logoUrl: e.target.value }))
                  }
                  placeholder="Defaults to Dark Mode Logo URL"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-slate-500 mb-1">
                  Expiry Reminder Days (comma-separated, e.g. 5,2,1)
                </label>
                <input
                  value={smtpConfig.expiryReminderDays}
                  onChange={(e) =>
                    setSmtpConfig((p) => ({ ...p, expiryReminderDays: e.target.value }))
                  }
                  placeholder="5,2,1"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            {/* Test SMTP */}
            <div className="border-t border-slate-200 dark:border-white/10 pt-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="Test recipient email (leave blank for your admin email)"
                  className="flex-1 min-w-[220px] rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={testSmtpMutation.isPending}
                  onClick={() => {
                    setTestEmailStatus({ type: "", text: "" });
                    testSmtpMutation.mutate(testEmail.trim());
                  }}
                  className="rounded-full border border-[var(--accent)]/50 bg-[var(--accent)]/10 hover:bg-[var(--accent)]/20 px-4 py-2 text-xs font-bold text-[var(--accent)] cursor-pointer disabled:opacity-60"
                >
                  {testSmtpMutation.isPending ? "Sending..." : "Send Test Email"}
                </button>
              </div>
              {testEmailStatus.text && (
                <div
                  className={`rounded-xl border px-3 py-2 text-xs ${
                    testEmailStatus.type === "error"
                      ? "border-red-500/30 bg-red-500/10 text-red-400"
                      : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
                  }`}
                >
                  {testEmailStatus.text}
                </div>
              )}
            </div>
          </div>

          {/* Match API (TheSportsDB Free / Paid) */}
          <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#11151e] p-6 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Match API (TheSportsDB)
                </h2>
                <p className="text-[11px] text-slate-400">
                  Switch between Free public access and your Paid API key/link used by{" "}
                  <span className="text-slate-300 font-semibold">Fetch from API</span>.
                </p>
              </div>
              <div className="flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/10 p-1 bg-slate-50 dark:bg-[#0b0f17]">
                <button
                  type="button"
                  onClick={() =>
                    setSportsApiConfig((p) => ({
                      ...p,
                      tier: "free",
                      apiKey: "123",
                    }))
                  }
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    sportsApiConfig.tier === "free"
                      ? "bg-[var(--accent)] text-slate-950"
                      : "text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Free (123)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSportsApiConfig((p) => ({
                      ...p,
                      tier: "paid",
                      apiKey: p.apiKey === "123" ? "" : p.apiKey,
                    }))
                  }
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                    sportsApiConfig.tier === "paid"
                      ? "bg-[var(--accent)] text-slate-950"
                      : "text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                  }`}
                >
                  Paid Key
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">
                  {sportsApiConfig.tier === "paid" ? "Paid API Key *" : "API Key (Free)"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type={showSportsKey ? "text" : "password"}
                    disabled={sportsApiConfig.tier === "free"}
                    value={sportsApiConfig.tier === "free" ? "123" : sportsApiConfig.apiKey}
                    onChange={(e) =>
                      setSportsApiConfig((p) => ({ ...p, apiKey: e.target.value }))
                    }
                    placeholder="Enter your TheSportsDB paid key"
                    className="flex-1 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none disabled:opacity-60"
                  />
                  {sportsApiConfig.tier === "paid" && (
                    <button
                      type="button"
                      onClick={() => setShowSportsKey((v) => !v)}
                      className="rounded-xl border border-slate-200 dark:border-white/15 px-3 py-2 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[var(--accent)] cursor-pointer shrink-0"
                    >
                      {showSportsKey ? "Hide" : "Show"}
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-slate-500 mb-1">API Base Link</label>
                <input
                  type="url"
                  value={sportsApiConfig.baseUrl}
                  onChange={(e) =>
                    setSportsApiConfig((p) => ({ ...p, baseUrl: e.target.value }))
                  }
                  placeholder="https://www.thesportsdb.com/api/v1/json"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
              {(sportsApiConfig.baseUrl || "https://www.thesportsdb.com/api/v1/json").replace(
                /\/+$/,
                ""
              )}
              /
              {sportsApiConfig.tier === "free"
                ? "123"
                : sportsApiConfig.apiKey
                  ? "••••••"
                  : "<api-key>"}
              /eventsnextleague.php
            </div>
          </div>

          <button
            type="submit"
            disabled={
              updateMutation.isPending ||
              uploadLogoMutation.isPending ||
              uploadLightLogoMutation.isPending
            }
            className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-60 px-6 py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
          >
            {updateMutation.isPending ? "Saving..." : "Save Settings"}
          </button>
        </form>
      )}
    </div>
  );
};

export default SettingsPage;
