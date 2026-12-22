const { ObjectId } = require("mongodb");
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

  const db = getDb();
  const [settings, pricingDocs] = await Promise.all([
    db.collection("site_settings").findOne({ _id: "default" }),
    db.collection("pricingplans").find({}).sort({ order: 1, _id: 1 }).toArray(),
  ]);
  const pricingPlans =
    pricingDocs.length > 0 ? pricingDocs : settings?.pricingPlans || [];
  const payload = {
    brand: settings?.brand || "ViaPlayCast",
    tagline: settings?.tagline || "ViaPlayCast Live Sports",
    logoUrl: settings?.logoUrl || "",
    lightLogoUrl: settings?.lightLogoUrl || "",
    faviconUrl: settings?.faviconUrl || "",
    showBrandText: Boolean(settings?.showBrandText),
    defaultTheme: settings?.defaultTheme || "dark",
    pricingPlans,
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
    themeColors: {
      accentColor: settings?.themeColors?.accentColor || "#16c75a",
      accentHoverColor: settings?.themeColors?.accentHoverColor || "#19d863",
      darkBgPrimary: settings?.themeColors?.darkBgPrimary || "#0b0f17",
      darkBgSurface: settings?.themeColors?.darkBgSurface || "#11151e",
      lightBgPrimary: settings?.themeColors?.lightBgPrimary || "#f8fafc",
      lightBgSurface: settings?.themeColors?.lightBgSurface || "#ffffff",
    },
    matchDurationHours: Number(settings?.matchDurationHours) || 3,
  };

  cache.set(cacheKey, payload, SITE_SETTINGS_TTL_MS);
  cache.setPublicCacheHeaders(res, false);
  return res.json(payload);
}

function getNormalizedChannelSources(ch) {
  if (Array.isArray(ch?.sources) && ch.sources.length > 0) {
    return ch.sources
      .filter((s) => s && typeof s.url === "string" && s.url.trim())
      .map((s, idx) => ({
        label: String(s.label || `Server ${idx + 1}`).trim(),
        url: s.url.trim(),
      }));
  }
  if (ch?.url && typeof ch.url === "string" && ch.url.trim()) {
    return [{ label: "Server 1", url: ch.url.trim() }];
  }
  return [];
}

async function listPublicChannels(_req, res) {
  cache.setPublicCacheHeaders(res, false);
  const docs = await getDb()
    .collection("channels")
    .find({ isHidden: { $ne: true } })
    .sort({ name: 1 })
    .toArray();

  const channels = docs.map((ch) => {
    const sources = getNormalizedChannelSources(ch);
    return {
      _id: ch._id,
      name: ch.name,
      category: ch.category || "all",
      serverCount: sources.length,
    };
  });

  return res.json({ channels });
}

async function getPublicChannelDetail(req, res) {
  cache.setPrivateNoStore(res);
  const rawId = String(req.params.id || "").trim();
  if (!ObjectId.isValid(rawId)) {
    return res.status(400).json({ error: "Invalid channel ID" });
  }

  const ch = await getDb()
    .collection("channels")
    .findOne({ _id: new ObjectId(rawId) });

  const isAdmin = req.user?.role === "admin";
  if (!ch || (ch.isHidden && !isAdmin)) {
    return res.status(404).json({ error: "Channel not found" });
  }

  const sources = getNormalizedChannelSources(ch);
  const hasValidPass = Boolean(
    req.user?.hasPass &&
      (!req.user?.planExpiresAt || new Date(req.user.planExpiresAt) > new Date())
  );
  const canAccess = Boolean(isAdmin || hasValidPass);

  return res.json({
    channel: {
      _id: ch._id,
      name: ch.name,
      category: ch.category || "all",
      serverCount: sources.length,
      locked: !canAccess,
      sources: canAccess ? sources : [],
    },
  });
}

module.exports = {
  health,
  siteSettings,
  presencePing,
  listPublicChannels,
  getPublicChannelDetail,
};
