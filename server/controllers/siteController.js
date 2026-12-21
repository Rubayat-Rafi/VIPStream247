const { getDb } = require("../db/mongo");
const cache = require("../utils/cache");
const { pingPresence } = require("../services/presenceService");

const SITE_SETTINGS_TTL_MS = 5 * 60 * 1000;

async function presencePing(req, res) {
  cache.setPrivateNoStore(res);
  const { visitorId, path, matchSlug, matchTitle, isWatching } = req.body || {};
  await pingPresence(getDb(), {
    visitorId,
    user: req.user || null,
    path,
    matchSlug,
    matchTitle,
    isWatching,
  });
  return res.json({ ok: true });
}

async function health(_req, res) {
  cache.setPrivateNoStore(res);
  try {
    await getDb().command({ ping: 1 });
    return res.json({ ok: true, service: "centgo-iptv-server", db: "mongodb" });
  } catch (err) {
    console.error("Healthcheck DB error:", err.message);
    return res.status(500).json({ ok: false, error: "Database unavailable" });
  }
}

async function siteSettings(_req, res) {
  const cacheKey = "site_settings";
  const cached = cache.get(cacheKey);
  if (cached !== undefined) {
    cache.setPublicCacheHeaders(res, true);
    return res.json(cached);
  }

  const settings = await getDb().collection("site_settings").findOne({ _id: "default" });
  const payload = {
    brand: settings?.brand || "VIPStream247",
    tagline: settings?.tagline || "VIPStream247 Live Sports",
    logoUrl: settings?.logoUrl || "",
    showBrandText: Boolean(settings?.showBrandText),
    defaultTheme: settings?.defaultTheme || "dark",
    pricingPlans: settings?.pricingPlans || [],
    affiliateConfig: {
      affiliateBase: settings?.affiliateConfig?.affiliateBase || "",
      affiliateM: settings?.affiliateConfig?.affiliateM || "",
      defaultAffiliateA: settings?.affiliateConfig?.defaultAffiliateA || "",
      defaultOfferId:
        settings?.affiliateConfig?.defaultOfferId !== undefined
          ? String(settings.affiliateConfig.defaultOfferId)
          : "21965449",
    },
    trialConfig: {
      enabled: settings?.trialConfig?.enabled !== undefined ? Boolean(settings.trialConfig.enabled) : true,
      durationSeconds: Number(settings?.trialConfig?.durationSeconds) || 60,
    },
    matchDurationHours: Number(settings?.matchDurationHours) || 3,
  };

  cache.set(cacheKey, payload, SITE_SETTINGS_TTL_MS);
  cache.setPublicCacheHeaders(res, false);
  return res.json(payload);
}

module.exports = {
  health,
  siteSettings,
  presencePing,
};
