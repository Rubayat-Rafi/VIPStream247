/**
 * Build a dynamic affiliate checkout URL for a pricing plan.
 *
 * Uses per-plan overrides (`plan.affiliateBase`, `plan.affiliateM`) when set,
 * otherwise falls back to global `affiliateConfig` stored in MongoDB
 * `site_settings`. Returns `null` if no base URL is configured yet.
 *
 * @param {object} plan pricing plan object (reads `offerId`, `affiliateBase`, `affiliateM`)
 * @param {string} email logged-in user's email → `aff_sub6`
 * @param {object} [affiliateConfig] global config from `/api/site-settings`
 * @param {string} [aOverride] optional fixed `a` override instead of localStorage
 */
export const buildAffiliateUrl = (
  plan,
  email,
  affiliateConfig = {},
  aOverride = ""
) => {
  const base = String(plan?.affiliateBase || affiliateConfig?.affiliateBase || "").trim();
  if (!base) return null;

  const offerId = String(
    plan?.offerId || affiliateConfig?.defaultOfferId || "21965449"
  ).trim();
  const m = String(plan?.affiliateM || affiliateConfig?.affiliateM || "").trim();
  const storedA = typeof window !== "undefined" ? localStorage.getItem("a") || "" : "";
  const storedSub3 =
    typeof window !== "undefined" ? localStorage.getItem("aff_sub3") || "" : "";
  const a = String(aOverride || storedA || affiliateConfig?.defaultAffiliateA || "").trim();

  // URLSearchParams escapes values so an email containing "+" arrives intact
  const params = new URLSearchParams();
  if (offerId) params.set("o", offerId);
  if (m) params.set("m", m);
  if (a) params.set("a", a);
  params.set("aff_sub3", storedSub3);
  params.set("aff_sub6", email || "");

  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${params.toString()}`;
};

/**
 * Fire-and-forget notification to the backend recording the latest plan a
 * signed-in user clicked on the pricing page. Never blocks checkout redirect.
 */
export const recordSelectedPlan = (axiosSecure, plan) => {
  if (!axiosSecure || !plan?.id) return;
  const a = typeof window !== "undefined" ? localStorage.getItem("a") || "" : "";
  const aff_sub3 = typeof window !== "undefined" ? localStorage.getItem("aff_sub3") || "" : "";

  axiosSecure
    .post("/pass/plan-click", {
      planId: plan.id,
      planName: plan.name || plan.label || "",
      offerId: plan.offerId || "",
      price: plan.price,
      a,
      aff_sub3,
    })
    .catch(() => {});
};
