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

const DEFAULT_PRICING_CONTENT = {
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

function sanitizeTitleSubtitleList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      title: String(item?.title ?? "").trim(),
      subtitle: String(item?.subtitle ?? "").trim(),
    }))
    .filter((item) => item.title || item.subtitle);
}

function sanitizeFaqList(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => ({
      q: String(item?.q ?? "").trim(),
      a: String(item?.a ?? "").trim(),
    }))
    .filter((item) => item.q || item.a);
}

function sanitizeCompareColumns(raw) {
  if (!Array.isArray(raw)) return [...DEFAULT_COMPARE_COLUMNS];
  return raw.map((c) => String(c ?? "").trim()).filter(Boolean);
}

function sanitizeCompareRows(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((row) => ({
      feature: String(row?.feature ?? "").trim(),
      values: Array.isArray(row?.values)
        ? row.values.map((v) => String(v ?? "").trim())
        : [],
    }))
    .filter((row) => row.feature || row.values.some(Boolean));
}

function normalizePricingContent(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const hasSavedColumns = Array.isArray(src.compareColumns);
  const compareRows =
    Array.isArray(src.compareRows) && (src.compareRows.length > 0 || hasSavedColumns)
      ? sanitizeCompareRows(src.compareRows)
      : DEFAULT_COMPARE_ROWS.map((r) => ({ feature: r.feature, values: [...r.values] }));

  return {
    heading: String(src.heading ?? "").trim(),
    description: String(src.description ?? "").trim(),
    orderButtonText: String(src.orderButtonText ?? "").trim(),
    highlights: Array.isArray(src.highlights)
      ? src.highlights.map((h) => String(h ?? "").trim()).filter(Boolean)
      : [],
    trustLine1: String(src.trustLine1 ?? "").trim(),
    trustLine2: String(src.trustLine2 ?? "").trim(),
    trustLine3: String(src.trustLine3 ?? "").trim(),
    showPerks: src.showPerks !== undefined ? Boolean(src.showPerks) : true,
    perks: sanitizeTitleSubtitleList(src.perks),
    showSteps: src.showSteps !== undefined ? Boolean(src.showSteps) : true,
    stepsTitle: String(src.stepsTitle ?? "").trim(),
    steps: sanitizeTitleSubtitleList(src.steps),
    showCompare: src.showCompare !== undefined ? Boolean(src.showCompare) : true,
    compareTitle:
      src.compareTitle !== undefined ? String(src.compareTitle).trim() : "Compare Plans",
    compareFeatureHeader: String(src.compareFeatureHeader ?? "").trim(),
    compareColumns: sanitizeCompareColumns(src.compareColumns),
    compareRows,
    showFaq: src.showFaq !== undefined ? Boolean(src.showFaq) : true,
    faqTitle: String(src.faqTitle ?? "").trim(),
    faqs: sanitizeFaqList(src.faqs),
    showCta: src.showCta !== undefined ? Boolean(src.showCta) : true,
    ctaTitle: String(src.ctaTitle ?? "").trim(),
    ctaDescription: String(src.ctaDescription ?? "").trim(),
    ctaButtonText: String(src.ctaButtonText ?? "").trim(),
  };
}

module.exports = {
  DEFAULT_COMPARE_COLUMNS,
  DEFAULT_COMPARE_ROWS,
  DEFAULT_PRICING_CONTENT,
  normalizePricingContent,
};
