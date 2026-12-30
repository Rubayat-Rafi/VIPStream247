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

const DEFAULT_COMPARE_COLUMNS = ["Basic", "Plus", "Premium"];

const DEFAULT_COMPARE_ROWS = [
  { feature: "Picture quality", values: ["HD", "Full HD", "4K Ultra HD"] },
  { feature: "Live TV channels", values: ["100+", "300+", "500+"] },
  { feature: "Screens at a time", values: ["1", "2", "4"] },
  { feature: "Movies & series", values: ["—", "✓", "✓"] },
  { feature: "Sports channels", values: ["—", "—", "✓"] },
  { feature: "Devices", values: ["Mobile & Smart TV", "Mobile, Smart TV & TV Box", "All devices"] },
  { feature: "Support", values: ["Email", "24/7 live chat", "Priority"] },
];

const EMPTY_PRICING_CONTENT = {
  heading: "",
  description: "",
  orderButtonText: "",
  highlights: [],
  trustLine1: "",
  trustLine2: "",
  trustLine3: "",
  showPerks: true,
  perks: [],
  showSteps: true,
  stepsTitle: "",
  steps: [],
  showCompare: true,
  compareTitle: "Compare Plans",
  compareFeatureHeader: "",
  compareColumns: DEFAULT_COMPARE_COLUMNS,
  compareRows: DEFAULT_COMPARE_ROWS,
  showFaq: true,
  faqTitle: "",
  faqs: [],
  showCta: true,
  ctaTitle: "",
  ctaDescription: "",
  ctaButtonText: "",
};

const EMPTY_FORM = {
  id: "",
  label: "",
  name: "",
  tagline: "",
  price: "",
  originalPrice: "",
  saveAmount: "",
  period: "30 days",
  durationDays: "30",
  deviceLimit: "1",
  popular: false,
  buttonText: "",
  boldFeaturesText: "",
  featuresText: "",
  showBillingDropdown: true,
  billingOptions: [],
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
  const [activeTab, setActiveTab] = useState("plans");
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
  const hasSavedCompareColumns = Array.isArray(settings?.pricingContent?.compareColumns);
  const savedContent = {
    ...EMPTY_PRICING_CONTENT,
    ...(settings?.pricingContent || {}),
    highlights: Array.isArray(settings?.pricingContent?.highlights)
      ? settings.pricingContent.highlights
      : [],
    perks: Array.isArray(settings?.pricingContent?.perks)
      ? settings.pricingContent.perks
      : [],
    steps: Array.isArray(settings?.pricingContent?.steps)
      ? settings.pricingContent.steps
      : [],
    compareTitle:
      settings?.pricingContent?.compareTitle !== undefined
        ? settings.pricingContent.compareTitle
        : "Compare Plans",
    compareColumns: hasSavedCompareColumns
      ? settings.pricingContent.compareColumns
      : DEFAULT_COMPARE_COLUMNS,
    compareRows:
      Array.isArray(settings?.pricingContent?.compareRows) &&
      (settings.pricingContent.compareRows.length > 0 || hasSavedCompareColumns)
        ? settings.pricingContent.compareRows
        : DEFAULT_COMPARE_ROWS,
    faqs: Array.isArray(settings?.pricingContent?.faqs)
      ? settings.pricingContent.faqs
      : [],
  };
  const contentForm = contentDraft || savedContent;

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
    saveContentMutation.mutate({
      heading: String(contentForm.heading ?? "").trim(),
      description: String(contentForm.description ?? "").trim(),
      orderButtonText: String(contentForm.orderButtonText ?? "").trim(),
      highlights: [],
      trustLine1: "",
      trustLine2: "",
      trustLine3: "",
      showPerks: Boolean(contentForm.showPerks),
      perks: (Array.isArray(contentForm.perks) ? contentForm.perks : [])
        .map((item) => ({
          title: String(item?.title ?? "").trim(),
          subtitle: String(item?.subtitle ?? "").trim(),
        }))
        .filter((item) => item.title || item.subtitle),
      showSteps: Boolean(contentForm.showSteps),
      stepsTitle: String(contentForm.stepsTitle ?? "").trim(),
      steps: (Array.isArray(contentForm.steps) ? contentForm.steps : [])
        .map((item) => ({
          title: String(item?.title ?? "").trim(),
          subtitle: String(item?.subtitle ?? "").trim(),
        }))
        .filter((item) => item.title || item.subtitle),
      showCompare: Boolean(contentForm.showCompare),
      compareTitle: String(contentForm.compareTitle ?? "").trim(),
      compareFeatureHeader: String(contentForm.compareFeatureHeader ?? "").trim(),
      ...(() => {
        const rawCols = Array.isArray(contentForm.compareColumns)
          ? contentForm.compareColumns
          : [];
        const keptColIndices = rawCols
          .map((c, idx) => (String(c ?? "").trim() ? idx : -1))
          .filter((idx) => idx >= 0);
        return {
          compareColumns: keptColIndices.map((idx) => String(rawCols[idx]).trim()),
          compareRows: (Array.isArray(contentForm.compareRows) ? contentForm.compareRows : [])
            .map((row) => ({
              feature: String(row?.feature ?? "").trim(),
              values: keptColIndices.map((idx) => String(row?.values?.[idx] ?? "").trim()),
            }))
            .filter((row) => row.feature || row.values.some(Boolean)),
        };
      })(),
      showFaq: Boolean(contentForm.showFaq),
      faqTitle: String(contentForm.faqTitle ?? "").trim(),
      faqs: (Array.isArray(contentForm.faqs) ? contentForm.faqs : [])
        .map((item) => ({
          q: String(item?.q ?? "").trim(),
          a: String(item?.a ?? "").trim(),
        }))
        .filter((item) => item.q || item.a),
      showCta: Boolean(contentForm.showCta),
      ctaTitle: String(contentForm.ctaTitle ?? "").trim(),
      ctaDescription: String(contentForm.ctaDescription ?? "").trim(),
      ctaButtonText: String(contentForm.ctaButtonText ?? "").trim(),
    });
  };

  const handleListItemChange = (listKey, idx, field, value) => {
    setContentDraft((prev) => {
      const base = prev || savedContent;
      const list = Array.isArray(base[listKey]) ? [...base[listKey]] : [];
      list[idx] = { ...(list[idx] || {}), [field]: value };
      return { ...base, [listKey]: list };
    });
  };

  const handleAddListItem = (listKey, emptyItem) => {
    setContentDraft((prev) => {
      const base = prev || savedContent;
      const list = Array.isArray(base[listKey]) ? [...base[listKey]] : [];
      list.push(emptyItem);
      return { ...base, [listKey]: list };
    });
  };

  const handleRemoveListItem = (listKey, idx) => {
    setContentDraft((prev) => {
      const base = prev || savedContent;
      const list = Array.isArray(base[listKey]) ? [...base[listKey]] : [];
      list.splice(idx, 1);
      return { ...base, [listKey]: list };
    });
  };

  const handleMovePlan = (idx, direction) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= plans.length) return;
    const reordered = plans.map((p) => {
      const { monthlyNote: _m, badgeColor: _b, ...cleanPlan } = p || {};
      return cleanPlan;
    });
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    savePlansMutation.mutate(reordered);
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
    let id =
      editingId ||
      (form.id.trim() ||
        form.label
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-"));
    if (!editingId) {
      const existingIds = new Set(plans.map((p) => String(p?.id || "")));
      const baseId = id || "plan";
      id = baseId;
      let suffix = 2;
      while (existingIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
    }

    const planObj = {
      id,
      label: form.label.trim(),
      name: form.name.trim() || `${form.label.trim()} Pass`,
      tagline: form.tagline.trim(),
      price: Number(form.price) || 0,
      originalPrice: form.originalPrice ? Number(form.originalPrice) : null,
      saveAmount: form.saveAmount ? Number(form.saveAmount) : null,
      period: form.period.trim() || `${form.durationDays || 30} days`,
      durationDays: Number(form.durationDays) || 30,
      deviceLimit: Math.max(1, Number(form.deviceLimit) || 1),
      popular: Boolean(form.popular),
      buttonText: form.buttonText.trim(),
      boldFeatures: String(form.boldFeaturesText || "")
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      badge: form.badge.trim() || null,
      showBillingDropdown: form.showBillingDropdown !== false,
      billingOptions: (Array.isArray(form.billingOptions) ? form.billingOptions : [])
        .filter(
          (o) =>
            String(o?.months ?? "").trim() !== "" &&
            String(o?.price ?? "").trim() !== ""
        )
        .map((o) => ({
          months: Math.max(1, Number(o.months)),
          price: Number(o.price),
        }))
        .filter((o) => Number.isFinite(o.months) && o.months > 0 && Number.isFinite(o.price) && o.price >= 0),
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
      tagline: p.tagline || "",
      price: String(p.price ?? ""),
      originalPrice: p.originalPrice ? String(p.originalPrice) : "",
      saveAmount: p.saveAmount ? String(p.saveAmount) : "",
      period: p.period || "30 days",
      durationDays: String(p.durationDays ?? 30),
      deviceLimit: String(p.deviceLimit ?? 1),
      popular: Boolean(p.popular),
      buttonText: p.buttonText || "",
      boldFeaturesText: Array.isArray(p.boldFeatures) ? p.boldFeatures.join("\n") : "",
      featuresText: Array.isArray(p.features) ? p.features.join("\n") : "",
      badge: p.badge || "",
      showBillingDropdown: p.showBillingDropdown !== false,
      billingOptions: Array.isArray(p.billingOptions)
        ? p.billingOptions.map((o) => ({
            months: String(o?.months ?? ""),
            price: String(o?.price ?? ""),
          }))
        : [],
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

  const editingHasAffiliateOverride = Boolean(
    editingId &&
      (() => {
        const current = plans.find((x) => x.id === editingId);
        return (
          current &&
          (current.affiliateProvider ||
            current.offerId ||
            current.affiliatePid ||
            current.affiliateBase ||
            current.affiliateM)
        );
      })()
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Pricing Plans &amp; Page Manager
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage plans, customize every Pricing page section, and configure affiliate checkout &amp; webhook.
          </p>
        </div>
        <a
          href="/price"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors shrink-0"
        >
          View Live Page
          <span aria-hidden="true">↗</span>
        </a>
      </div>

      {/* Tab Switcher */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-white/10 pb-3">
        {[
          { id: "plans", label: `Pricing Plans (${plans.length})` },
          { id: "content", label: "Page Content & Sections" },
          { id: "affiliate", label: "Affiliate & Webhook" },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-full px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                isActive
                  ? "bg-[var(--accent)] text-slate-950 shadow-sm"
                  : "border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] text-slate-600 dark:text-slate-300 hover:border-[var(--accent)]/60"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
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
      {activeTab === "affiliate" && (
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
      )}

      {/* Pricing Page Content & Sections */}
      {activeTab === "content" && (
      <form
        onSubmit={handleSaveContent}
        className="space-y-4 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] px-5 py-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Pricing Page Content &amp; Sections
            </h2>
            <p className="text-[11px] text-slate-400">
              Expand any section below to edit text, items, or toggle visibility, then click Save All Content.
            </p>
          </div>
          <button
            type="submit"
            disabled={saveContentMutation.isPending}
            className="rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] px-5 py-2 text-xs font-bold text-slate-950 cursor-pointer shrink-0"
          >
            {saveContentMutation.isPending ? "Saving..." : "Save All Content"}
          </button>
        </div>

        {/* Banner & Defaults */}
        <details
          open
          className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-4"
        >
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <span>Banner &amp; Order Button</span>
            <span className="rounded-full bg-[var(--accent)]/15 px-2.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
              Always Visible
            </span>
          </summary>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-white/10">
          <div>
            <label className="block text-slate-500 mb-1">Banner Heading</label>
            <input
              value={contentForm.heading ?? ""}
              onChange={(e) => handleContentChange("heading", e.target.value)}
              placeholder="Choose Your Plan"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Banner Subtitle</label>
            <input
              value={contentForm.description ?? ""}
              onChange={(e) => handleContentChange("description", e.target.value)}
              placeholder="Live sports, TV channels and more"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Default Order Button Text</label>
            <input
              value={contentForm.orderButtonText ?? ""}
              onChange={(e) => handleContentChange("orderButtonText", e.target.value)}
              placeholder="Order Now"
              className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
          </div>
        </details>

        {/* Perks Strip */}
        <details className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <span>Perks Strip</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                contentForm.showPerks !== false
                  ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400"
              }`}
            >
              {contentForm.showPerks !== false
                ? `Visible · ${(contentForm.perks || []).length} items`
                : "Hidden"}
            </span>
          </summary>
          <div className="border-t border-slate-200 dark:border-white/10 pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white cursor-pointer">
              <input
                type="checkbox"
                checked={contentForm.showPerks !== false}
                onChange={(e) => handleContentChange("showPerks", e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Show Perks Strip ({(contentForm.perks || []).length})
            </label>
            <button
              type="button"
              onClick={() => handleAddListItem("perks", { title: "", subtitle: "" })}
              className="rounded-full border border-[var(--accent)]/40 px-3 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
            >
              + Add Perk
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(contentForm.perks || []).map((perk, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] p-2.5"
              >
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                  <input
                    value={perk.title || ""}
                    onChange={(e) => handleListItemChange("perks", idx, "title", e.target.value)}
                    placeholder="Title (e.g. Instant Activation)"
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0e121a] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                  <input
                    value={perk.subtitle || ""}
                    onChange={(e) => handleListItemChange("perks", idx, "subtitle", e.target.value)}
                    placeholder="Subtitle"
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0e121a] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveListItem("perks", idx)}
                  className="text-[11px] font-semibold text-red-400 hover:underline shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          </div>
        </details>

        {/* How It Works */}
        <details className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <span>How It Works</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                contentForm.showSteps !== false
                  ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400"
              }`}
            >
              {contentForm.showSteps !== false
                ? `Visible · ${(contentForm.steps || []).length} steps`
                : "Hidden"}
            </span>
          </summary>
          <div className="border-t border-slate-200 dark:border-white/10 pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white cursor-pointer">
              <input
                type="checkbox"
                checked={contentForm.showSteps !== false}
                onChange={(e) => handleContentChange("showSteps", e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Show How It Works ({(contentForm.steps || []).length})
            </label>
            <button
              type="button"
              onClick={() => handleAddListItem("steps", { title: "", subtitle: "" })}
              className="rounded-full border border-[var(--accent)]/40 px-3 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
            >
              + Add Step
            </button>
          </div>
          <input
            value={contentForm.stepsTitle ?? ""}
            onChange={(e) => handleContentChange("stepsTitle", e.target.value)}
            placeholder="How It Works"
            className="w-full sm:w-72 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="space-y-2">
            {(contentForm.steps || []).map((step, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] p-2.5"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-bold text-slate-950">
                  {idx + 1}
                </span>
                <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                  <input
                    value={step.title || ""}
                    onChange={(e) => handleListItemChange("steps", idx, "title", e.target.value)}
                    placeholder="Step title"
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0e121a] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                  <input
                    value={step.subtitle || ""}
                    onChange={(e) => handleListItemChange("steps", idx, "subtitle", e.target.value)}
                    placeholder="Step description"
                    className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0e121a] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveListItem("steps", idx)}
                  className="text-[11px] font-semibold text-red-400 hover:underline shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
          </div>
        </details>

        {/* Compare Table */}
        <details className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <span>Compare Plans Table</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                contentForm.showCompare !== false
                  ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400"
              }`}
            >
              {contentForm.showCompare !== false
                ? `Visible · ${(contentForm.compareRows || []).length} rows`
                : "Hidden"}
            </span>
          </summary>
          <div className="border-t border-slate-200 dark:border-white/10 pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white cursor-pointer">
              <input
                type="checkbox"
                checked={contentForm.showCompare !== false}
                onChange={(e) => handleContentChange("showCompare", e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Show Compare Plans Table
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setContentDraft((prev) => {
                    const base = prev || savedContent;
                    const cols = [...(base.compareColumns || []), ""];
                    const rows = (base.compareRows || []).map((r) => ({
                      ...r,
                      values: [...(r.values || []), ""],
                    }));
                    return { ...base, compareColumns: cols, compareRows: rows };
                  })
                }
                className="rounded-full border border-slate-300 dark:border-white/20 px-3 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-[var(--accent)] cursor-pointer"
              >
                + Add Column
              </button>
              <button
                type="button"
                onClick={() =>
                  handleAddListItem("compareRows", {
                    feature: "",
                    values: (contentForm.compareColumns || []).map(() => ""),
                  })
                }
                className="rounded-full border border-[var(--accent)]/40 px-3 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
              >
                + Add Row
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">Section Title</label>
              <input
                value={contentForm.compareTitle ?? ""}
                onChange={(e) => handleContentChange("compareTitle", e.target.value)}
                placeholder="Compare Plans"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">
                First Column Header (Optional)
              </label>
              <input
                value={contentForm.compareFeatureHeader ?? ""}
                onChange={(e) =>
                  handleContentChange("compareFeatureHeader", e.target.value)
                }
                placeholder="Leave blank for no header"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-500">Column Headers</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(contentForm.compareColumns || []).map((col, cIdx) => (
                <div key={cIdx} className="flex items-center gap-1.5">
                  <input
                    value={col}
                    onChange={(e) =>
                      setContentDraft((prev) => {
                        const base = prev || savedContent;
                        const cols = [...(base.compareColumns || [])];
                        cols[cIdx] = e.target.value;
                        return { ...base, compareColumns: cols };
                      })
                    }
                    placeholder={`Column ${cIdx + 1}`}
                    className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                  {(contentForm.compareColumns || []).length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setContentDraft((prev) => {
                          const base = prev || savedContent;
                          const cols = (base.compareColumns || []).filter((_, i) => i !== cIdx);
                          const rows = (base.compareRows || []).map((r) => ({
                            ...r,
                            values: (r.values || []).filter((_, i) => i !== cIdx),
                          }));
                          return { ...base, compareColumns: cols, compareRows: rows };
                        })
                      }
                      aria-label="Remove column"
                      className="text-[11px] font-semibold text-red-400 hover:underline px-1 cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold text-slate-500">Table Rows</div>
            {(contentForm.compareRows || []).map((row, rIdx) => (
              <div
                key={rIdx}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    value={row.feature || ""}
                    onChange={(e) =>
                      handleListItemChange("compareRows", rIdx, "feature", e.target.value)
                    }
                    placeholder="Feature name (e.g. Live TV channels)"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0e121a] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveListItem("compareRows", rIdx)}
                    className="text-[11px] font-semibold text-red-400 hover:underline shrink-0 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                {(contentForm.compareColumns || []).length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {(contentForm.compareColumns || []).map((col, cIdx) => (
                      <div key={cIdx}>
                        <label className="block text-[10px] text-slate-400 mb-0.5 truncate">
                          {col || `Column ${cIdx + 1}`}
                        </label>
                        <input
                          value={row.values?.[cIdx] || ""}
                          onChange={(e) => {
                            const cols = contentForm.compareColumns || [];
                            const nextVals = cols.map((_, idx) =>
                              idx === cIdx ? e.target.value : row.values?.[idx] || ""
                            );
                            handleListItemChange("compareRows", rIdx, "values", nextVals);
                          }}
                          placeholder="e.g. ✓ / 500+ / —"
                          className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0e121a] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
          </div>
        </details>

        {/* FAQ Section */}
        <details className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <span>FAQ Accordion</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                contentForm.showFaq !== false
                  ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400"
              }`}
            >
              {contentForm.showFaq !== false
                ? `Visible · ${(contentForm.faqs || []).length} FAQs`
                : "Hidden"}
            </span>
          </summary>
          <div className="border-t border-slate-200 dark:border-white/10 pt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white cursor-pointer">
              <input
                type="checkbox"
                checked={contentForm.showFaq !== false}
                onChange={(e) => handleContentChange("showFaq", e.target.checked)}
                className="accent-[var(--accent)]"
              />
              Show FAQ Section ({(contentForm.faqs || []).length})
            </label>
            <button
              type="button"
              onClick={() => handleAddListItem("faqs", { q: "", a: "" })}
              className="rounded-full border border-[var(--accent)]/40 px-3 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
            >
              + Add FAQ
            </button>
          </div>
          <input
            value={contentForm.faqTitle ?? ""}
            onChange={(e) => handleContentChange("faqTitle", e.target.value)}
            placeholder="Frequently Asked Questions"
            className="w-full sm:w-72 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
          />
          <div className="space-y-2">
            {(contentForm.faqs || []).map((faq, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] p-3 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    value={faq.q || ""}
                    onChange={(e) => handleListItemChange("faqs", idx, "q", e.target.value)}
                    placeholder="Question"
                    className="flex-1 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0e121a] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveListItem("faqs", idx)}
                    className="text-[11px] font-semibold text-red-400 hover:underline shrink-0 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={faq.a || ""}
                  onChange={(e) => handleListItemChange("faqs", idx, "a", e.target.value)}
                  placeholder="Answer"
                  className="w-full rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0e121a] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            ))}
          </div>
          </div>
        </details>

        {/* Bottom CTA */}
        <details className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[var(--bg-surface)] p-5 space-y-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <span>Bottom CTA Banner</span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                contentForm.showCta !== false
                  ? "bg-[var(--accent)]/15 text-[var(--accent)]"
                  : "bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400"
              }`}
            >
              {contentForm.showCta !== false ? "Visible" : "Hidden"}
            </span>
          </summary>
          <div className="border-t border-slate-200 dark:border-white/10 pt-3 space-y-3">
          <label className="inline-flex items-center gap-2 font-bold text-slate-900 dark:text-white cursor-pointer">
            <input
              type="checkbox"
              checked={contentForm.showCta !== false}
              onChange={(e) => handleContentChange("showCta", e.target.checked)}
              className="accent-[var(--accent)]"
            />
            Show Bottom CTA Banner
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-500 mb-1">CTA Title</label>
              <input
                value={contentForm.ctaTitle ?? ""}
                onChange={(e) => handleContentChange("ctaTitle", e.target.value)}
                placeholder="Ready to start watching?"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">CTA Subtitle (Optional)</label>
              <input
                value={contentForm.ctaDescription ?? ""}
                onChange={(e) => handleContentChange("ctaDescription", e.target.value)}
                placeholder="Auto: Plans starting from $X.XX..."
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-500 mb-1">CTA Button Text</label>
              <input
                value={contentForm.ctaButtonText ?? ""}
                onChange={(e) => handleContentChange("ctaButtonText", e.target.value)}
                placeholder="View Plans"
                className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          </div>
          </div>
        </details>
      </form>
      )}

      {activeTab === "plans" && (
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
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Plan Basics &amp; Pricing
            </div>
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

            <div className="border-t border-slate-200 dark:border-white/10 pt-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Card Display &amp; Features
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-500 mb-1">Card Subtitle (Tagline)</label>
                <input
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                  placeholder="e.g. For solo viewing"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Billing Period Label</label>
                <input
                  value={form.period}
                  onChange={(e) => setForm({ ...form, period: e.target.value })}
                  placeholder="e.g. month / 30 days"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                <label className="block text-slate-500 mb-1">Button Text (Optional)</label>
                <input
                  value={form.buttonText}
                  onChange={(e) => setForm({ ...form, buttonText: e.target.value })}
                  placeholder="Order Now"
                  className="w-full rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#161b26] px-3 py-2 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.popular)}
                onChange={(e) => setForm({ ...form, popular: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              Highlight as Featured / Most Popular
            </label>

            <div>
              <label className="block text-slate-500 mb-1">
                Highlighted Top Features (one per line, bold)
              </label>
              <textarea
                rows={3}
                value={form.boldFeaturesText}
                onChange={(e) => setForm({ ...form, boldFeaturesText: e.target.value })}
                placeholder={"HD Quality (720p/1080p)\nInstant Activation\n1 Device at a Time"}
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

            {/* Billing Period Dropdown (Display Only) */}
            <details className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0b0f17]/40 p-3 space-y-3">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                <span>Billing Period Dropdown (Display)</span>
                <span className="text-[10px] font-medium normal-case text-slate-400">
                  {form.showBillingDropdown !== false ? "Shown" : "Hidden"}
                </span>
              </summary>
              <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-white/10">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.showBillingDropdown !== false}
                    onChange={(e) =>
                      setForm({ ...form, showBillingDropdown: e.target.checked })
                    }
                    className="accent-[var(--accent)]"
                  />
                  Show &ldquo;Choose billing period&rdquo; dropdown on card
                </label>
                <p className="text-[11px] text-slate-400">
                  Display-only selector — Order Now always uses this plan&apos;s single checkout URL.
                  Add rows (e.g. 1 month = 12.33, 2 months = 24.66) to show the dropdown on this card.
                </p>
                <div className="space-y-2">
                  {(form.billingOptions || []).map((opt, idx) => (
                    <div key={idx} className="grid grid-cols-[68px_minmax(0,1fr)_auto] items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        value={opt.months}
                        onChange={(e) => {
                          const next = [...(form.billingOptions || [])];
                          next[idx] = { ...next[idx], months: e.target.value };
                          setForm({ ...form, billingOptions: next });
                        }}
                        placeholder="Months"
                        className="w-full min-w-0 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                      />
                      <input
                        type="number"
                        step="0.01"
                        min={0}
                        value={opt.price}
                        onChange={(e) => {
                          const next = [...(form.billingOptions || [])];
                          next[idx] = { ...next[idx], price: e.target.value };
                          setForm({ ...form, billingOptions: next });
                        }}
                        placeholder="Price ($)"
                        className="w-full min-w-0 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-[#161b26] px-2.5 py-1.5 text-slate-900 dark:text-white focus:border-[var(--accent)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...(form.billingOptions || [])];
                          next.splice(idx, 1);
                          setForm({ ...form, billingOptions: next });
                        }}
                        className="text-[11px] font-semibold text-red-400 hover:underline shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      billingOptions: [
                        ...(form.billingOptions || []),
                        { months: "", price: "" },
                      ],
                    })
                  }
                  className="rounded-full border border-[var(--accent)]/40 px-3 py-1 text-[11px] font-semibold text-[var(--accent)] hover:bg-[var(--accent)]/10 cursor-pointer"
                >
                  + Add Period
                </button>
              </div>
            </details>

            {/* Per-Plan Affiliate Overrides */}
            <details
              key={editingId || "new"}
              open={editingHasAffiliateOverride}
              className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-[#0b0f17]/40 p-3 space-y-3"
            >
              <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-300">
                <span>Affiliate Overrides (Optional)</span>
                <span className="text-[10px] font-medium normal-case text-slate-400">
                  Uses global ({activeProvider}) if blank
                </span>
              </summary>
              <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-white/10">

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
            </details>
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
              : plans.map((p, idx) => (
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
                    {(p.badge || p.popular) && (
                      <span className="rounded-full bg-[var(--accent)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                        {p.badge || "FEATURED"}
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

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0 || savePlansMutation.isPending}
                    onClick={() => handleMovePlan(idx, -1)}
                    aria-label="Move plan up"
                    title="Move up"
                    className="rounded-full border border-slate-200 dark:border-white/15 px-2 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-[var(--accent)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    disabled={idx === plans.length - 1 || savePlansMutation.isPending}
                    onClick={() => handleMovePlan(idx, 1)}
                    aria-label="Move plan down"
                    title="Move down"
                    className="rounded-full border border-slate-200 dark:border-white/15 px-2 py-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:border-[var(--accent)] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                  >
                    ↓
                  </button>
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
      )}

      {/* Auto-Subscription Webhook Endpoint Card */}
      {activeTab === "affiliate" && (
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
      )}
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
