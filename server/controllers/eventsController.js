const crypto = require("crypto");
const { getDb } = require("../db/mongo");
const cache = require("../utils/cache");
const { alertMissingServer } = require("../services/presenceService");

function getClientIpHash(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "");
  const rawIp = fwd.split(",")[0].trim() || String(req.socket?.remoteAddress || "unknown");
  const salt = process.env.SESSION_SECRET || "trial_salt";
  return crypto.createHmac("sha256", salt).update(rawIp).digest("hex");
}

const EVENTS_TTL_MS = 60 * 1000;
const SEARCH_TTL_MS = 60 * 1000;

function isValidHttpUrl(str) {
  try {
    const u = new URL(String(str || "").trim());
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseUtcMs(ev) {
  if (ev?.strTimestamp) {
    const raw = String(ev.strTimestamp).trim().replace(" ", "T");
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw);
    const ms = new Date(hasTz ? raw : `${raw}Z`).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  if (ev?.dateEvent) {
    const t = String(ev.strTime || "20:00:00").trim();
    const normT = t.length === 5 ? `${t}:00` : t;
    const ms = new Date(`${String(ev.dateEvent).trim()}T${normT}Z`).getTime();
    if (Number.isFinite(ms)) return ms;
  }
  return NaN;
}

function stripPrivateStreamFields(doc) {
  const { sources, embedUrl: _embedUrl, ...rest } = doc;
  return {
    ...rest,
    hasSources: Array.isArray(sources) && sources.some((s) => s?.url),
  };
}

async function listEvents(req, res) {
  const sport = String(req.query.sport || "soccer");
  const league = req.query.league ? String(req.query.league) : null;
  const date = req.query.date ? String(req.query.date) : null;
  const q = req.query.q ? String(req.query.q).trim() : null;

  const cacheKey = `events:${sport}:${league || ""}:${date || "all"}:${(q || "").toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) {
    cache.setPublicCacheHeaders(res, true);
    return res.json(cached);
  }

  const query = { isPublished: true };
  if (sport && sport !== "all") {
    query.sport = sport;
  }
  const andConditions = [];

  if (league) {
    andConditions.push({ $or: [{ leagueSlug: league }, { idLeague: league }] });
  }
  if (date && date !== "all") {
    query.dateEvent = date;
  }
  if (q) {
    const regex = new RegExp(escapeRegex(q), "i");
    andConditions.push({
      $or: [
        { strEvent: regex },
        { strHomeTeam: regex },
        { strAwayTeam: regex },
        { strLeague: regex },
      ],
    });
  }

  if (andConditions.length > 0) {
    query.$and = andConditions;
  }

  const rawEvents = await getDb()
    .collection("matches")
    .find(query)
    .sort({ strTimestamp: 1 })
    .toArray();

  const events = rawEvents.map(stripPrivateStreamFields);
  const payload = { sport, count: events.length, events };

  cache.set(cacheKey, payload, EVENTS_TTL_MS);
  cache.setPublicCacheHeaders(res, false);
  return res.json(payload);
}

async function getEventDetail(req, res) {
  cache.setPrivateNoStore(res);
  const db = getDb();
  const match = await db.collection("matches").findOne({ slug: req.params.slug });
  const isAdmin = req.user?.role === "admin";

  if (!match || (!match.isPublished && !isAdmin)) {
    return res.status(404).json({ error: "Match not found" });
  }

  let allSources = Array.isArray(match.sources)
    ? match.sources.filter((s) => s && typeof s.url === "string" && s.url.trim())
    : [];

  if (allSources.length === 0) {
    const customStream = await db
      .collection("custom_streams")
      .findOne({ matchSlug: req.params.slug });
    allSources = Array.isArray(customStream?.sources)
      ? customStream.sources.filter((s) => s?.url)
      : customStream?.embedUrl
      ? [{ label: "Server 1", url: customStream.embedUrl }]
      : [];
  }

  const settings = await db.collection("site_settings").findOne({ _id: "default" });
  const durationHours =
    Number(match.durationHours) || Number(settings?.matchDurationHours) || 3;

  const hasValidPass = Boolean(
    req.user?.hasPass &&
      (!req.user?.planExpiresAt || new Date(req.user.planExpiresAt) > new Date())
  );
  const startMs = parseUtcMs(match);
  const isFinished =
    Number.isFinite(startMs) && Date.now() > startMs + durationHours * 60 * 60 * 1000;
  const isLive = Number.isFinite(startMs) && Date.now() >= startMs && !isFinished;

  if (isLive && !isFinished && allSources.length === 0) {
    alertMissingServer(db, match).catch(() => {});
  }

  let canAccess = false;
  let trial = { enabled: false, durationSeconds: 0 };
  let subscriptionExpired = false;

  if (isFinished) {
    canAccess = false;
    subscriptionExpired = false;
  } else if (req.user) {
    canAccess = Boolean(hasValidPass || isAdmin);
    subscriptionExpired = Boolean(!canAccess && req.user.isExpired);
  } else {
    const trialEnabled =
      settings?.trialConfig?.enabled !== undefined ? Boolean(settings.trialConfig.enabled) : true;
    const trialSeconds = Number(settings?.trialConfig?.durationSeconds) || 60;

    if (!trialEnabled || !isLive || allSources.length === 0) {
      trial = {
        enabled: trialEnabled,
        durationSeconds: trialSeconds,
        remainingSeconds: 0,
        used: false,
        expiresAt: null,
      };
      canAccess = false;
    } else {
      const rawDeviceId = String(req.headers["x-device-id"] || "").trim();
      const deviceId = /^[a-zA-Z0-9_-]{8,80}$/.test(rawDeviceId) ? rawDeviceId : "";
      const ipHash = getClientIpHash(req);
      const orClauses = [{ ipHash }];
      if (deviceId) orClauses.unshift({ deviceId });

      const trialsCol = db.collection("guest_trials");
      const existingTrial = await trialsCol.findOne({ $or: orClauses });
      const nowMs = Date.now();

      if (!existingTrial) {
        const startedAt = new Date(nowMs);
        const expiresAt = new Date(nowMs + trialSeconds * 1000);
        await trialsCol.insertOne({
          deviceId: deviceId || ipHash,
          ipHash,
          matchSlug: match.slug,
          startedAt,
          expiresAt,
        });
        trial = {
          enabled: true,
          durationSeconds: trialSeconds,
          remainingSeconds: trialSeconds,
          used: false,
          expiresAt,
        };
        canAccess = true;
      } else {
        const expMs = new Date(existingTrial.expiresAt).getTime();
        if (expMs > nowMs) {
          const remainingSeconds = Math.max(0, Math.ceil((expMs - nowMs) / 1000));
          trial = {
            enabled: true,
            durationSeconds: trialSeconds,
            remainingSeconds,
            used: remainingSeconds === 0,
            expiresAt: existingTrial.expiresAt,
          };
          canAccess = remainingSeconds > 0;
        } else {
          trial = {
            enabled: true,
            durationSeconds: trialSeconds,
            remainingSeconds: 0,
            used: true,
            expiresAt: existingTrial.expiresAt,
          };
          canAccess = false;
        }
      }
    }
  }

  return res.json({
    event: {
      ...match,
      durationHours,
      isFinished,
      hasSources: allSources.length > 0,
      sources: canAccess ? allSources : [],
      embedUrl: canAccess ? allSources[0]?.url || "" : "",
      trial,
      subscriptionExpired,
    },
  });
}

async function updateEventStream(req, res) {
  const { embedUrl, sources } = req.body || {};
  const normalizedSources = Array.isArray(sources)
    ? sources
        .filter((s) => s && typeof s.url === "string" && isValidHttpUrl(s.url))
        .map((s, idx) => ({
          label: String(s.label || `Server ${idx + 1}`).trim(),
          url: s.url.trim(),
        }))
    : embedUrl && typeof embedUrl === "string" && isValidHttpUrl(embedUrl)
    ? [{ label: "Server 1", url: embedUrl.trim() }]
    : [];

  if (normalizedSources.length === 0) {
    return res.status(400).json({ error: "At least one valid stream source URL is required" });
  }

  const db = getDb();
  await Promise.all([
    db.collection("custom_streams").updateOne(
      { matchSlug: req.params.slug },
      {
        $set: {
          matchSlug: req.params.slug,
          sources: normalizedSources,
          embedUrl: normalizedSources[0].url,
          updatedAt: new Date(),
        },
      },
      { upsert: true }
    ),
    db.collection("matches").updateOne(
      { slug: req.params.slug },
      {
        $set: {
          sources: normalizedSources,
          embedUrl: normalizedSources[0].url,
          updatedAt: new Date(),
        },
      }
    ),
  ]);

  cache.invalidatePrefix("events:");
  cache.invalidatePrefix("search:");

  return res.json({ ok: true, sources: normalizedSources });
}

async function searchAll(req, res) {
  const q = String(req.query.q || "").trim();
  if (!q) {
    cache.setPublicCacheHeaders(res, false);
    return res.json({ leagues: [], events: [] });
  }

  const cacheKey = `search:${q.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) {
    cache.setPublicCacheHeaders(res, true);
    return res.json(cached);
  }

  const db = getDb();
  const regex = new RegExp(escapeRegex(q), "i");
  const [matchedLeagues, rawEvents] = await Promise.all([
    db
      .collection("leagues")
      .find({ $or: [{ name: regex }, { country: regex }] })
      .limit(8)
      .toArray(),
    db
      .collection("matches")
      .find({
        isPublished: true,
        $or: [
          { strEvent: regex },
          { strHomeTeam: regex },
          { strAwayTeam: regex },
          { strLeague: regex },
        ],
      })
      .sort({ strTimestamp: 1 })
      .limit(12)
      .toArray(),
  ]);

  const payload = {
    leagues: matchedLeagues,
    events: rawEvents.map(stripPrivateStreamFields),
  };

  cache.set(cacheKey, payload, SEARCH_TTL_MS);
  cache.setPublicCacheHeaders(res, false);
  return res.json(payload);
}

module.exports = {
  listEvents,
  getEventDetail,
  updateEventStream,
  searchAll,
};
