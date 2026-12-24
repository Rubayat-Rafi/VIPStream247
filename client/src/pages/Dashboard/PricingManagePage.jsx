import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAxiosPublic } from "../../hooks/useAxiosPublic";
import { useAxiosSecure } from "../../hooks/useAxiosSecure";
import { buildAffiliateUrl } from "../../utils/checkoutUrl";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal/ConfirmDeleteModal";

const EMPTY_AFFILIATE = {
  provider: "o18a",
  affiliateBase: "",
  affiliateM: "",
  defaultAffiliateA: "",
  defaultOfferId: "21965449",
  affshubBase: "https://go.affshub.com/go.php",
  affshubOid: "200",
  defaultPid: "",
  defaultSub1: "",
  defaultSub2: "",
  defaultSub3: "",
  customTemplate: "",
};

const CUSTOM_TEMPLATE_PLACEHOLDERS = [
  "{oid}",
  "{o}",
  "{m}",
  "{a}",
  "{aff_sub3}",
  "{pid}",
  "{sub1}",
  "{sub2}",
  "{sub3}",
  "{clickid}",
  "{email}",
];

const DEFAULT_PRICING_HIGHLIGHTS = [
  "Monthly Premium Pass: 24/7 Free Customer Support",
  "Instant Account Activation",
  "Access to Over 50+ Sports Channels in One Place",
  "Pay-Per-View (PPV) Events",
  "No Geo-restriction",
  "Easy Access",
];

const EMPTY_PRICING_CONTENT = {
  heading: "Select plan",
  description:
    "Watch RODEO, NFL, NCA, MLB, NHL, NBA, SOCCER, FIGHT, RUGBY, RACING, AWARD, COMIC & More!",
  highlights: DEFAULT_PRICING_HIGHLIGHTS,
  trustLine1: "Complete this purchase through our partner service - KLIKOMICS",
  trustLine2: "No Rebill: One-time payment, no auto-renewal.",
  trustLine3: "Instant Activation! Check Your Email Inbox For Stream Access Details.",
};

const DEFAULT_FEATURES_TEXT =
  "Access to Live Games, Events & Comics\nDevices: •Smart Phone •TAB •Computer";

const EMPTY_FORM = {
  id: "",
  label: "",
  name: "",
  price: "",
  originalPrice: "",
  saveAmount: "",
  period: "30 days",
  durationDays: "30",
  deviceLimit: "1",
  featuresText: DEFAULT_FEATURES_TEXT,
  badge: "",
  affiliateProvider: "",
  offerId: "",
  affiliatePid: "",
  affiliateBase: "",
  affiliateM: "",
};

const PricingManagePage = () => {
  const axiosPublic = useAxiosPublic();
  const axiosSecure = useAxiosSecure();
  const queryClient = useQueryClient();
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [affiliateDraft, setAffiliateDraft] = useState(null);
  const [contentDraft, setContentDraft] = useState(null);
  const [deletePlanTarget, setDeletePlanTarget] = useState(null);
  const [message, setMessage] = useState({ type: "success", text: "" });

  const { data: settings, isLoading: isLoadingSettings } = useQuery({
    queryKey: ["site-settings"],
    queryFn: async () => (await axiosPublic.get("/site-settings")).data,
  });

  const plans = settings?.pricingPlans || [];
  const savedAffiliate = {
    ...EMPTY_AFFILIATE,
    ...(settings?.affiliateConfig || {}),
  };
  const affiliateForm = affiliateDraft || savedAffiliate;
  const savedContent = {
    ...EMPTY_PRICING_CONTENT,
    ...(settings?.pricingContent || {}),
    highlights:
      Array.isArray(settings?.pricingContent?.highlights) &&
      settings.pricingContent.highlights.length > 0
        ? settings.pricingContent.highlights
        : DEFAULT_PRICING_HIGHLIGHTS,
  };
  const contentForm = contentDraft || savedContent;
  const highlightsValue =
    typeof contentForm.highlightsText === "string"
      ? contentForm.highlightsText
      : (Array.isArray(contentForm.highlights)
          ? contentForm.highlights
          : DEFAULT_PRICING_HIGHLIGHTS
        ).join("\n");

  const showNotice = (text, type = "success") => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: "success", text: "" }), 4000);
  };

  const saveAffiliateMutation = useMutation({
    mutationFn: (affiliateConfig) =>
      axiosSecure.put("/admin/site-settings", { affiliateConfig }),
    onSuccess: (res) => {
      const saved = res?.data?.settings?.affiliateConfig;
      if (!saved) {
        showNotice(
          "Server did not return affiliateConfig. Please restart your Express backend server (npm start in server) and try again.",
          "error"
        );
        return;
      }
      queryClient.setQueryData(["site-settings"], (old) =>
        old ? { ...old, affiliateConfig: saved } : old
      );
      queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      setAffiliateDraft(null);
      showNotice("Global affiliate checkout settings saved!", "success");
    },
    onError: (err) => {
      showNotice(
        err?.response?.data?.error || "Failed to save affiliate settings.",
        "error"
      );
    },
  });

  const savePlansMutation = useMutation({
    mutationFn: (pricingPlans) =>
      axiosSecure.put("/admin/site-settings", { pricingPlans }),
    onSuccess: (res) => {
      const updatedPlans = res?.data?.settings?.pricingPlans;
      if (Array.isArray(updatedPlans)) {
        queryClient.setQueryData(["site-settings"], (old) =>
          old ? { ...old, pricingPlans: updatedPlans } : old
        );
      }
      queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      setForm(EMPTY_FORM);
      setEditingId(null);
      setDeletePlanTarget(null);
      showNotice("Pricing plans updated!", "success");
    },
    onError: (err) => {
      showNotice(
        err?.response?.data?.error || "Failed to update pricing plans.",
        "error"
      );
    },
  });

  const saveContentMutation = useMutation({
    mutationFn: (pricingContent) =>
      axiosSecure.put("/admin/site-settings", { pricingContent }),
    onSuccess: (res) => {
      const saved = res?.data?.settings?.pricingContent;
      if (saved) {
        queryClient.setQueryData(["site-settings"], (old) =>
          old ? { ...old, pricingContent: saved } : old
        );
      }
      queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      setContentDraft(null);
      showNotice("Pricing card content saved!", "success");
    },
    onError: (err) => {
      showNotice(
        err?.response?.data?.error || "Failed to save pricing content.",
        "error"
      );
    },
  });

  const handleContentChange = (field, value) => {
    setContentDraft((prev) => ({
      ...(prev || savedContent),
      [field]: value,
    }));
  };

  const handleSaveContent = (e) => {
    e.preventDefault();
    const highlights = String(highlightsValue || "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    saveContentMutation.mutate({
      heading: String(contentForm.heading || "").trim(),
      description: String(contentForm.description || "").trim(),
      highlights,
      trustLine1: String(contentForm.trustLine1 || "").trim(),
      trustLine2: String(contentForm.trustLine2 || "").trim(),
      trustLine3: String(contentForm.trustLine3 || "").trim(),
    });
  };

  const handleAffiliateChange = (field, value) => {
    setAffiliateDraft((prev) => ({
      ...(prev || savedAffiliate),
      [field]: value,
    }));
  };

  const handleSaveAffiliate = (e) => {
    e.preventDefault();
    saveAffiliateMutation.mutate({
      provider: ["o18a", "affshub", "custom"].includes(affiliateForm.provider)
        ? affiliateForm.provider
        : "o18a",
      affiliateBase: String(affiliateForm.affiliateBase || "").trim(),
      affiliateM: String(affiliateForm.affiliateM || "").trim(),
      defaultAffiliateA: String(affiliateForm.defaultAffiliateA || "").trim(),
      defaultOfferId: String(affiliateForm.defaultOfferId ?? "21965449").trim(),
      affshubBase:
        String(affiliateForm.affshubBase || "").trim() || "https://go.affshub.com/go.php",
      affshubOid: String(affiliateForm.affshubOid ?? "200").trim(),
      defaultPid: String(affiliateForm.defaultPid || "").trim(),
      defaultSub1: String(affiliateForm.defaultSub1 || "").trim(),
      defaultSub2: String(affiliateForm.defaultSub2 || "").trim(),
      defaultSub3: String(affiliateForm.defaultSub3 || "").trim(),
      customTemplate: String(affiliateForm.customTemplate || "").trim(),
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const id =
      editingId ||
      (form.id.trim() ||
        form.label
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-"));

    const planObj = {
      id,
      label: form.label.trim(),
      name: form.name.trim() || `${form.label.trim()} Pass`,
      price: Number(form.price) || 0,
      originalPrice: form.originalPrice ? Number(form.originalPrice) : null,
      saveAmount: form.saveAmount ? Number(form.saveAmount) : null,
      period: form.period.trim() || `${form.durationDays || 30} days`,
      durationDays: Number(form.durationDays) || 30,
      deviceLimit: Math.max(1, Number(form.deviceLimit) || 1),
      badge: form.badge.trim() || null,
      affiliateProvider: form.affiliateProvider || "",
      offerId: form.offerId.trim(),
      affiliatePid: form.affiliatePid.trim(),
      affiliateBase: form.affiliateBase.trim(),
      affiliateM: form.affiliateM.trim(),
      features: String(form.featuresText || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
    };

    const updated = editingId
      ? plans.map((p) => {
          const { monthlyNote: _m, badgeColor: _b, ...cleanPlan } = p || {};
          return p.id === editingId ? { ...cleanPlan, ...planObj } : cleanPlan;
        })
      : [
          ...plans.map((p) => {
            const { monthlyNote: _m, badgeColor: _b, ...cleanPlan } = p || {};
            return cleanPlan;
          }),
          planObj,
        ];

    savePlansMutation.mutate(updated);
  };

  const handleEdit = (p) => {
    setEditingId(p.id);
    setForm({
      id: p.id,
      label: p.label || p.name,
      name: p.name,
      price: String(p.price ?? ""),
      originalPrice: p.originalPrice ? String(p.originalPrice) : "",
      saveAmount: p.saveAmount ? String(p.saveAmount) : "",
      period: p.period || "30 days",
      durationDays: String(p.durationDays ?? 30),
      deviceLimit: String(p.deviceLimit ?? 1),
      featuresText:
        Array.isArray(p.features) && p.features.length > 0
          ? p.features.join("\n")
          : DEFAULT_FEATURES_TEXT,
      badge: p.badge || "",
      affiliateProvider: p.affiliateProvider || "",
      offerId: p.offerId || "",
      affiliatePid: p.affiliatePid || "",
      affiliateBase: p.affiliateBase || "",
      affiliateM: p.affiliateM || "",
    });
  };

  const handleDelete = (id) => {
    savePlansMutation.mutate(plans.filter((p) => p.id !== id));
  };

  const activeProvider = ["o18a", "affshub", "custom"].includes(affiliateForm.provider)
    ? affiliateForm.provider
    : "o18a";

  const demoOverrides = {
    a: affiliateForm.defaultAffiliateA || "DEMO_A",
    aff_sub3: "event",
    pid: affiliateForm.defaultPid || "10114",
    sub1: affiliateForm.defaultSub1 || "DEMO_SUB1",
    sub2: affiliateForm.defaultSub2 || "DEMO_SUB2",
    sub3: affiliateForm.defaultSub3 || "DEMO_SUB3",
    clickid: "DEMO_CLICK",
  };

  const globalPreviewUrl = buildAffiliateUrl(
    {},
    "user@example.com",
    { ...affiliateForm, provider: activeProvider },
    demoOverrides
  );

  const previewUrl = buildAffiliateUrl(
    form,
    "user@example.com",
    { ...affiliateForm, provider: activeProvider },
    demoOverrides
  );

  const rawApiBase = (
    import.meta.env.VITE_API_BASE_URL ||
    import.meta.env.VITE_API_URL ||
    ""
  ).trim();
  const backendApiBase = /^https?:\/\//i.test(rawApiBase)
    ? rawApiBase
    : "https://vipstream247-production.up.railway.app/api";
  const webhookUrl = `${backendApiBase.replace(/\/$/, "")}/payment/offer-webhook`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
          Pricing Plans &amp; Affiliate Checkout
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Configure global affiliate checkout settings and create/edit plans with optional Offer
          IDs and custom base URLs.
        </p>
      </div>

      {message.text && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs ${
            message.type === "error"
              ? "border-red-500/30 bg-red-500/10 text-red-400"
              : "border-[var(--accent)]/30 bg-[var(--accent)]/10 text-[var(--accent)]"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Global Affiliate Checkout Config */}
      <form
        onSubmit={handleSaveAffiliate}
        className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Global Affiliate Checkout Settings
            </h2>
            <p className="text-[11px] text-slate-400">
              Both formats are saved independently so you can switch any time. Landing{" "}
              <code className="text-[var(--accent)]">a</code>,{" "}
              <code className="text-[var(--accent)]">aff_sub3</code>,{" "}
              <code className="text-[var(--accent)]">pid</code>,{" "}
              <code className="text-[var(--accent)]">sub1–sub3</code>, and{" "}
              <code className="text-[var(--accent)]">clickid</code> params are captured automatically.
            </p>
          </div>
          <button
            type="submit"
            disabled={saveAffiliateMutation.isPending}
            className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer shrink-0"
          >
            {saveAffiliateMutation.isPending ? "Saving..." : "Save Affiliate Settings"}
          </button>
        </div>

        {/* Provider / Format Switcher */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {[
            { id: "o18a", label: "Offer18 (o18a)" },
            { id: "affshub", label: "Affshub (go.php)" },
            { id: "custom", label: "Custom Template" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleAffiliateChange("provider", opt.id)}
              className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer ${
                activeProvider === opt.id
                  ? "bg-[var(--accent)] text-slate-950"
                  : "border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#161b26] text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]/60"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {activeProvider === "o18a" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Affiliate Base URL</label>
              <input
                type="text"
                value={affiliateForm.affiliateBase || ""}
                onChange={(e) => handleAffiliateChange("affiliateBase", e.target.value)}
                placeholder="https://affshubs.o18a.com/c"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Default OID (param o)</label>
              <input
                value={affiliateForm.defaultOfferId ?? "21965449"}
                onChange={(e) => handleAffiliateChange("defaultOfferId", e.target.value)}
                placeholder="21965449"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Affiliate M (param m)</label>
              <input
                value={affiliateForm.affiliateM || ""}
                onChange={(e) => handleAffiliateChange("affiliateM", e.target.value)}
                placeholder="e.g. 456"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Default Affiliate A (fallback)</label>
              <input
                value={affiliateForm.defaultAffiliateA || ""}
                onChange={(e) => handleAffiliateChange("defaultAffiliateA", e.target.value)}
                placeholder="e.g. 229014"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
        )}

        {activeProvider === "affshub" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            <div className="lg:col-span-2">
              <label className="block text-slate-500 mb-1">Affshub Base URL</label>
              <input
                type="text"
                value={affiliateForm.affshubBase || ""}
                onChange={(e) => handleAffiliateChange("affshubBase", e.target.value)}
                placeholder="https://go.affshub.com/go.php or https://go.affshub.fun/go.php"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Default OID (param oid)</label>
              <input
                value={affiliateForm.affshubOid ?? "200"}
                onChange={(e) => handleAffiliateChange("affshubOid", e.target.value)}
                placeholder="200"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Default PID (param pid)</label>
              <input
                value={affiliateForm.defaultPid || ""}
                onChange={(e) => handleAffiliateChange("defaultPid", e.target.value)}
                placeholder="e.g. 10114"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Default sub1 (fallback)</label>
              <input
                value={affiliateForm.defaultSub1 || ""}
                onChange={(e) => handleAffiliateChange("defaultSub1", e.target.value)}
                placeholder="Uses URL sub1 / clickid first"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Default sub2 (fallback)</label>
              <input
                value={affiliateForm.defaultSub2 || ""}
                onChange={(e) => handleAffiliateChange("defaultSub2", e.target.value)}
                placeholder="Uses URL sub2 first"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">Default sub3 (fallback)</label>
              <input
                value={affiliateForm.defaultSub3 || ""}
                onChange={(e) => handleAffiliateChange("defaultSub3", e.target.value)}
                placeholder="Uses URL sub3 / clickid / aff_sub3 first"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
        )}

        {activeProvider === "custom" && (
          <div className="space-y-2.5 text-xs">
            <div>
              <label className="block text-slate-500 mb-1">Custom URL Template</label>
              <input
                type="text"
                value={affiliateForm.customTemplate || ""}
                onChange={(e) => handleAffiliateChange("customTemplate", e.target.value)}
                placeholder="https://go.affshub.fun/go.php?oid={oid}&pid={pid}&sub1={sub1}&sub3={sub3}&sub6={email}"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 font-mono text-[11px] text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-400 mr-1">Insert placeholder:</span>
              {CUSTOM_TEMPLATE_PLACEHOLDERS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    handleAffiliateChange(
                      "customTemplate",
                      `${affiliateForm.customTemplate || ""}${tag}`
                    )
                  }
                  className="rounded-md border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-2 py-0.5 font-mono text-[10px] text-[var(--accent)] hover:border-[var(--accent)] cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] p-3 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Global Checkout URL Live Preview
          </div>
          {globalPreviewUrl ? (
            <p className="text-[11px] text-[var(--accent)] break-all font-mono">
              {globalPreviewUrl}
            </p>
          ) : (
            <p className="text-[11px] text-slate-400">
              Enter a base URL or template above to preview the generated checkout link.
            </p>
          )}
        </div>
      </form>

      {/* Pricing Card Content (Dynamic Copy) */}
      <form
        onSubmit={handleSaveContent}
        className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Pricing Card Content
            </h2>
            <p className="text-[11px] text-slate-400">
              Edit the heading, subtitle, and trust lines displayed on the pricing card across the site.
            </p>
          </div>
          <button
            type="submit"
            disabled={saveContentMutation.isPending}
            className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer shrink-0"
          >
            {saveContentMutation.isPending ? "Saving..." : "Save Content"}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-slate-500 mb-1">Heading</label>
            <input
              value={contentForm.heading || ""}
              onChange={(e) => handleContentChange("heading", e.target.value)}
              placeholder="Select plan"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Description / Subtitle</label>
            <input
              value={contentForm.description || ""}
              onChange={(e) => handleContentChange("description", e.target.value)}
              placeholder="Watch RODEO, NFL, NCA..."
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-slate-500 mb-1">
              Included Highlights (one per line)
            </label>
            <textarea
              rows={6}
              value={highlightsValue}
              onChange={(e) => handleContentChange("highlightsText", e.target.value)}
              placeholder={DEFAULT_PRICING_HIGHLIGHTS.join("\n")}
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-slate-500 mb-1">Trust Line 1 (Highlighted Green)</label>
            <input
              value={contentForm.trustLine1 || ""}
              onChange={(e) => handleContentChange("trustLine1", e.target.value)}
              placeholder="Complete this purchase through our partner service - KLIKOMICS"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Trust Line 2</label>
            <input
              value={contentForm.trustLine2 || ""}
              onChange={(e) => handleContentChange("trustLine2", e.target.value)}
              placeholder="No Rebill: One-time payment, no auto-renewal."
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Trust Line 3</label>
            <input
              value={contentForm.trustLine3 || ""}
              onChange={(e) => handleContentChange("trustLine3", e.target.value)}
              placeholder="Instant Activation! Check Your Email Inbox For Stream Access Details."
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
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
              {editingId ? "Edit Plan" : "Add New Plan"}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
                className="text-xs text-slate-400 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>

          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Short Label *</label>
                <input
                  required
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="e.g. 1 Month"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Full Pass Name</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="1 Month Pass"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-slate-500 mb-1">Price ($) *</label>
                <input
                  required
                  type="number"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="20.00"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Original ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.originalPrice}
                  onChange={(e) => setForm({ ...form, originalPrice: e.target.value })}
                  placeholder="64.00"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Save ($)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.saveAmount}
                  onChange={(e) => setForm({ ...form, saveAmount: e.target.value })}
                  placeholder="44.00"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Duration (Days)</label>
                <input
                  type="number"
                  value={form.durationDays}
                  onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
                  placeholder="30"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Device Limit *</label>
                <input
                  required
                  type="number"
                  min={1}
                  max={50}
                  value={form.deviceLimit}
                  onChange={(e) => setForm({ ...form, deviceLimit: e.target.value })}
                  placeholder="e.g. 3, 5, 10"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-500 mb-1">Badge Text</label>
              <input
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
                placeholder="MOST POPULAR"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-500 mb-1">
                Plan Features (one per line)
              </label>
              <textarea
                rows={3}
                value={form.featuresText}
                onChange={(e) => setForm({ ...form, featuresText: e.target.value })}
                placeholder={"Access to Live Games, Events & Comics\nDevices: •Smart Phone •TAB •Computer"}
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            {/* Per-Plan Affiliate Overrides */}
            <div className="border-t border-slate-200 dark:border-white/10 pt-3 space-y-3">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Affiliate Checkout (Per Plan)
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Provider Override</label>
                <select
                  value={form.affiliateProvider}
                  onChange={(e) => setForm({ ...form, affiliateProvider: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                >
                  <option value="">Use Global Setting ({activeProvider})</option>
                  <option value="o18a">Offer18 (o18a)</option>
                  <option value="affshub">Affshub (go.php)</option>
                  <option value="custom">Custom Template</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-500 mb-1">Offer ID (o / oid)</label>
                  <input
                    value={form.offerId}
                    onChange={(e) => setForm({ ...form, offerId: e.target.value })}
                    placeholder="e.g. 21965449 / 200"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-500 mb-1">Custom PID (Affshub)</label>
                  <input
                    value={form.affiliatePid}
                    onChange={(e) => setForm({ ...form, affiliatePid: e.target.value })}
                    placeholder="e.g. 10114"
                    className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-500 mb-1">
                  Custom Affiliate Base URL / Template (Optional)
                </label>
                <input
                  type="text"
                  value={form.affiliateBase}
                  onChange={(e) => setForm({ ...form, affiliateBase: e.target.value })}
                  placeholder="Overrides global base URL or custom template"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1">Custom Affiliate M (Offer18)</label>
                <input
                  value={form.affiliateM}
                  onChange={(e) => setForm({ ...form, affiliateM: e.target.value })}
                  placeholder="Overrides global m"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] p-3 space-y-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Checkout URL Preview
                </div>
                {previewUrl ? (
                  <p className="text-[11px] text-[var(--accent)] break-all font-mono">{previewUrl}</p>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    Set a global or custom Affiliate Base URL to preview the generated link.
                  </p>
                )}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savePlansMutation.isPending}
            className="w-full rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] py-2.5 text-xs font-bold text-slate-950 cursor-pointer"
          >
            {savePlansMutation.isPending ? "Saving..." : editingId ? "Update Plan" : "Add Plan"}
          </button>
        </form>

        <div className="xl:col-span-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] overflow-hidden">
          <div className="border-b border-slate-200 dark:border-white/10 px-5 py-3.5 text-sm font-bold text-slate-900 dark:text-white">
            Active Pricing Plans ({plans.length})
          </div>
          <div className="divide-y divide-slate-200 dark:divide-white/[0.06]">
            {isLoadingSettings
              ? [1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="flex items-center justify-between gap-3 px-5 py-4 animate-pulse"
                  >
                    <div className="space-y-1.5">
                      <div className="h-4 w-40 rounded bg-slate-200 dark:bg-white/10" />
                      <div className="h-3 w-28 rounded bg-slate-200 dark:bg-white/10" />
                    </div>
                    <div className="flex gap-2">
                      <div className="h-6 w-12 rounded-full bg-slate-200 dark:bg-white/10" />
                      <div className="h-6 w-14 rounded-full bg-slate-200 dark:bg-white/10" />
                    </div>
                  </div>
                ))
              : plans.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-xs"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {p.label || p.name}
                    </span>
                    <span className="font-extrabold text-[var(--accent)]">
                      ${Number(p.price).toFixed(2)}
                    </span>
                    {p.badge && (
                      <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                        {p.badge}
                      </span>
                    )}
                    {p.offerId && (
                      <span className="rounded-full bg-slate-100 dark:bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                        Offer: {p.offerId}
                      </span>
                    )}
                    {p.affiliateBase && (
                      <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[10px] font-semibold text-blue-400">
                        Custom Base
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {p.name} · {p.durationDays || 30} days · {p.deviceLimit || 1} device
                    {(Number(p.deviceLimit) || 1) === 1 ? "" : "s"}
                    {p.saveAmount ? ` · Save $${Number(p.saveAmount).toFixed(2)}` : ""}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleEdit(p)}
                    className="rounded-full border border-slate-200 dark:border-white/15 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletePlanTarget(p)}
                    className="rounded-full border border-red-500/30 px-2.5 py-1 text-[11px] font-semibold text-red-400 hover:bg-red-500/10 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Auto-Subscription Webhook Endpoint Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Auto-Subscription Webhook Endpoint
            </h2>
            <p className="text-[11px] text-slate-400">
              Send a POST request here after payment succeeds to automatically activate or renew the
              user&apos;s plan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(webhookUrl);
            }}
            className="rounded-full border border-[var(--accent)]/50 px-3.5 py-1.5 text-[11px] font-bold text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
          >
            Copy Webhook URL
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2.5 font-mono text-[11px] text-slate-800 dark:text-[var(--accent)] break-all">
          POST {webhookUrl}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0b0f17] px-3.5 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 overflow-x-auto">
          {`{ "email": "user@example.com", "transactionId": "TXN_123456" }`}
        </div>

        <p className="text-[11px] text-slate-400">
          Matches the plan the user clicked (<code className="text-slate-300">selectedPlans</code>
          ), stacks remaining days on early renewals, ignores duplicate{" "}
          <code className="text-slate-300">transactionId</code> calls, logs revenue, and fires a
          dashboard notification. Optional secret header:{" "}
          <code className="text-slate-300">X-Webhook-Secret</code> (set{" "}
          <code className="text-slate-300">WEBHOOK_SECRET</code> in{" "}
          <code className="text-slate-300">server/.env</code>).
        </p>
      </div>
      <ConfirmDeleteModal
        open={Boolean(deletePlanTarget)}
        title="Delete Pricing Plan"
        description={`Delete pricing plan "${deletePlanTarget?.label || deletePlanTarget?.name || ""}"?`}
        isPending={savePlansMutation.isPending}
        onCancel={() => setDeletePlanTarget(null)}
        onConfirm={() => deletePlanTarget && handleDelete(deletePlanTarget.id)}
      />
    </div>
  );
};

export default PricingManagePage;
