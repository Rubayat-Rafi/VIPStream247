const URL_TRACKING_KEY = "viaplaycast_url_tracking";
export const TRACKING_PARAM_KEYS = [
  "a",
  "aff_sub3",
  "pid",
  "sub1",
  "sub2",
  "sub3",
  "clickid",
];

const safeGet = (key) =>
  typeof window !== "undefined" ? localStorage.getItem(key) || "" : "";

const safeSet = (key, val) => {
  if (typeof window !== "undefined" && val !== undefined && val !== null && String(val).trim()) {
    localStorage.setItem(key, String(val).trim());
  }
};

const readUrlTracking = () => {
  if (typeof window === "undefined") return {};
  try {
    const raw = sessionStorage.getItem(URL_TRACKING_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const writeUrlTracking = (obj) => {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(URL_TRACKING_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage errors
  }
};

/**
 * Append any URL-captured tracking params that are missing from `searchParams`.
 * Returns `{ params, changed }` without mutating keys already present in the URL.
 */
export const mergePersistedTrackingParams = (searchParams) => {
  const merged = new URLSearchParams(searchParams || "");
  const saved = readUrlTracking();
  let changed = false;

  for (const key of TRACKING_PARAM_KEYS) {
    const val = saved[key];
    if (val && !merged.get(key)) {
      merged.set(key, String(val));
      changed = true;
    }
  }

  return { params: merged, changed };
};

/**
 * Capture incoming landing tracking parameters for both Offer18 (o18a)
 * and Affshub (go.php) formats into localStorage (checkout) and sessionStorage
 * (so URL tracking params persist in the address bar across navigations).
 */
export const captureTrackingParams = (searchParams, affiliateConfig = {}) => {
  if (typeof window === "undefined" || !searchParams) return;

  const getParam = (name) => String(searchParams.get(name) || "").trim();

  // Persist exact keys that arrived in the URL so they stay in the URL across routes
  const currentUrlTracking = readUrlTracking();
  let urlTrackingChanged = false;
  for (const key of TRACKING_PARAM_KEYS) {
    const val = getParam(key);
    if (val && currentUrlTracking[key] !== val) {
      currentUrlTracking[key] = val;
      urlTrackingChanged = true;
    }
  }
  if (urlTrackingChanged) {
    writeUrlTracking(currentUrlTracking);
  }

  // Offer18 params
  const urlA = getParam("a");
  const urlAffSub3 = getParam("aff_sub3");

  // Affshub params
  const urlPid = getParam("pid");
  const urlSub1 = getParam("sub1");
  const urlSub2 = getParam("sub2");
  const urlSub3 = getParam("sub3");
  const urlClickId = getParam("clickid");

  if (urlA) {
    safeSet("a", urlA);
  } else if (!safeGet("a") && affiliateConfig?.defaultAffiliateA) {
    safeSet("a", affiliateConfig.defaultAffiliateA);
  }

  if (urlAffSub3) safeSet("aff_sub3", urlAffSub3);

  if (urlPid) {
    safeSet("pid", urlPid);
  } else if (!safeGet("pid") && affiliateConfig?.defaultPid) {
    safeSet("pid", affiliateConfig.defaultPid);
  }

  if (urlClickId) safeSet("clickid", urlClickId);

  if (urlSub1) {
    safeSet("sub1", urlSub1);
  } else if (urlClickId) {
    safeSet("sub1", urlClickId);
  }

  if (urlSub2) safeSet("sub2", urlSub2);

  if (urlSub3) {
    safeSet("sub3", urlSub3);
  } else if (urlClickId) {
    safeSet("sub3", urlClickId);
  }
};

/**
 * Build a dynamic affiliate checkout URL for a pricing plan.
 *
 * Supports three formats controlled from Admin Dashboard → Pricing Plans:
 *  - "o18a":    {base}?o={offerId}&m={m}&a={a}&aff_sub3={aff_sub3}&aff_sub6={email}
 *  - "affshub": {base}?oid={oid}&pid={pid}&sub1={sub1}&sub2={sub2}&sub3={sub3}&sub6={email}
 *  - "custom":  URL template with {oid}, {o}, {m}, {a}, {aff_sub3}, {pid}, {sub1}, {sub2}, {sub3}, {clickid}, {email}
 *
 * @param {object} plan pricing plan object (reads optional per-plan overrides)
 * @param {string} email logged-in user's email
 * @param {object} [affiliateConfig] global config from `/api/site-settings`
 * @param {string|object} [overrides] optional string (`a` override) or overrides object
 */
export const buildAffiliateUrl = (
  plan,
  email,
  affiliateConfig = {},
  overrides = {}
) => {
  const overrideObj =
    typeof overrides === "string"
      ? { a: overrides }
      : overrides && typeof overrides === "object"
        ? overrides
        : {};

  const rawProvider = String(
    plan?.affiliateProvider || affiliateConfig?.provider || "o18a"
  )
    .trim()
    .toLowerCase();
  const provider = ["o18a", "affshub", "custom"].includes(rawProvider)
    ? rawProvider
    : "o18a";

  const storedA = safeGet("a");
  const storedAffSub3 = safeGet("aff_sub3");
  const storedPid = safeGet("pid");
  const storedSub1 = safeGet("sub1");
  const storedSub2 = safeGet("sub2");
  const storedSub3 = safeGet("sub3");
  const storedClickId = safeGet("clickid");

  const a = String(
    overrideObj.a || storedA || affiliateConfig?.defaultAffiliateA || ""
  ).trim();
  const affSub3 = String(overrideObj.aff_sub3 || storedAffSub3 || "").trim();
  const clickid = String(overrideObj.clickid || storedClickId || "").trim();
  const pid = String(
    plan?.affiliatePid || overrideObj.pid || storedPid || affiliateConfig?.defaultPid || ""
  ).trim();
  const sub1 = String(
    overrideObj.sub1 || storedSub1 || clickid || affiliateConfig?.defaultSub1 || ""
  ).trim();
  const sub2 = String(
    overrideObj.sub2 || storedSub2 || affiliateConfig?.defaultSub2 || ""
  ).trim();
  const sub3 = String(
    overrideObj.sub3 || storedSub3 || clickid || affSub3 || affiliateConfig?.defaultSub3 || ""
  ).trim();
  const cleanEmail = String(email || "").trim();
  const m = String(plan?.affiliateM || affiliateConfig?.affiliateM || "").trim();

  if (provider === "affshub") {
    const base = String(
      plan?.affiliateBase || affiliateConfig?.affshubBase || ""
    ).trim();
    if (!base) return null;

    const oid = String(
      plan?.offerId || affiliateConfig?.affshubOid || "200"
    ).trim();

    try {
      const urlObj = new URL(base);
      if (plan?.offerId || (!urlObj.searchParams.has("oid") && oid)) {
        urlObj.searchParams.set("oid", oid);
      }
      if (plan?.affiliatePid || (!urlObj.searchParams.has("pid") && pid)) {
        urlObj.searchParams.set("pid", pid);
      }
      urlObj.searchParams.set("sub1", sub1);
      urlObj.searchParams.set("sub2", sub2);
      urlObj.searchParams.set("sub3", sub3);
      urlObj.searchParams.set("sub6", cleanEmail);
      return urlObj.toString();
    } catch {
      const params = new URLSearchParams();
      if (oid) params.set("oid", oid);
      if (pid) params.set("pid", pid);
      params.set("sub1", sub1);
      params.set("sub2", sub2);
      params.set("sub3", sub3);
      params.set("sub6", cleanEmail);

      const separator = base.includes("?") ? "&" : "?";
      return `${base}${separator}${params.toString()}`;
    }
  }

  if (provider === "custom") {
    const tpl = String(
      plan?.affiliateBase || affiliateConfig?.customTemplate || ""
    ).trim();
    if (!tpl || !/^https?:\/\//i.test(tpl)) return null;

    const oid = String(
      plan?.offerId || affiliateConfig?.affshubOid || affiliateConfig?.defaultOfferId || ""
    ).trim();
    const o = String(
      plan?.offerId || affiliateConfig?.defaultOfferId || affiliateConfig?.affshubOid || ""
    ).trim();

    const values = {
      oid,
      o,
      m,
      a,
      aff_sub3: affSub3,
      pid,
      sub1,
      sub2,
      sub3,
      clickid,
      email: cleanEmail,
    };

    return tpl.replace(/\{([a-z0-9_]+)\}/gi, (match, key) => {
      const lower = String(key).toLowerCase();
      if (Object.prototype.hasOwnProperty.call(values, lower)) {
        return encodeURIComponent(values[lower]);
      }
      return match;
    });
  }

  // Default: Offer18 ("o18a")
  const base = String(
    plan?.affiliateBase || affiliateConfig?.affiliateBase || ""
  ).trim();
  if (!base) return null;

  const offerId = String(
    plan?.offerId || affiliateConfig?.defaultOfferId || "21965449"
  ).trim();

  // URLSearchParams escapes values so an email containing "+" arrives intact
  try {
    const urlObj = new URL(base);
    if (plan?.offerId || (!urlObj.searchParams.has("o") && offerId)) {
      urlObj.searchParams.set("o", offerId);
    }
    if (plan?.affiliateM || (!urlObj.searchParams.has("m") && m)) {
      urlObj.searchParams.set("m", m);
    }
    if (a) urlObj.searchParams.set("a", a);
    urlObj.searchParams.set("aff_sub3", affSub3);
    urlObj.searchParams.set("aff_sub6", cleanEmail);
    return urlObj.toString();
  } catch {
    const params = new URLSearchParams();
    if (offerId) params.set("o", offerId);
    if (m) params.set("m", m);
    if (a) params.set("a", a);
    params.set("aff_sub3", affSub3);
    params.set("aff_sub6", cleanEmail);

    const separator = base.includes("?") ? "&" : "?";
    return `${base}${separator}${params.toString()}`;
  }
};

/**
 * Fire-and-forget notification to the backend recording the latest plan a
 * signed-in user clicked on the pricing page. Never blocks checkout redirect.
 */
export const recordSelectedPlan = (axiosSecure, plan) => {
  if (!axiosSecure || !plan?.id) return;

  axiosSecure
    .post("/pass/plan-click", {
      planId: plan.id,
      planName: plan.name || plan.label || "",
      offerId: plan.offerId || "",
      price: plan.price,
      a: safeGet("a"),
      aff_sub3: safeGet("aff_sub3"),
      pid: safeGet("pid"),
      sub1: safeGet("sub1"),
      sub2: safeGet("sub2"),
      sub3: safeGet("sub3"),
      clickid: safeGet("clickid"),
    })
    .catch(() => {});
};
