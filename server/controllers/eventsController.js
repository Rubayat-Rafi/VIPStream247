const crypto = require("crypto");
const { getDb } = require("../db/mongo");
const cache = require("../utils/cache");
const { alertMissingServer } = require("../services/presenceService");

function getClientIpHash(req) {
  const rawIp = String(req.ip || req.socket?.remoteAddress || "unknown").trim();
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
    const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normT);
    const ms = new Date(`${String(ev.dateEvent).trim()}T${hasTz ? normT : `${normT}Z`}`).getTime();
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
  const rawTzOffset = req.query.tzOffset;
  const parsedTzOffset =
    rawTzOffset !== undefined && rawTzOffset !== "" ? Number(rawTzOffset) : NaN;
  const tzOffset =
    Number.isInteger(parsedTzOffset) && parsedTzOffset >= -840 && parsedTzOffset <= 840
      ? parsedTzOffset
      : null;

  const tzKey = date && date !== "all" && tzOffset !== null ? tzOffset : "utc";
  const cacheKey = `events:${sport}:${league || ""}:${date || "all"}:${tzKey}:${(q || "").toLowerCase()}`;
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
  let localWindow = null;

  if (league) {
    andConditions.push({ $or: [{ leagueSlug: league }, { idLeague: league }] });
  }
  if (date && date !== "all") {
    if (tzOffset !== null && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const [y, m, d] = date.split("-").map(Number);
      const localStartMs = Date.UTC(y, m - 1, d, 0, 0, 0, 0) + tzOffset * 60 * 1000;
      const localEndMs = localStartMs + 24 * 60 * 60 * 1000;
      const prevDate = new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
      const nextDate = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
      query.dateEvent = { $in: [prevDate, date, nextDate] };
      localWindow = { startMs: localStartMs, endMs: localEndMs };
    } else {
      query.dateEvent = date;
    }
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

  let rawEvents = await getDb()
    .collection("matches")
    .find(query)
    .sort({ strTimestamp: 1 })
    .toArray();

  if (localWindow) {
    rawEvents = rawEvents.filter((ev) => {
      const ms = parseUtcMs(ev);
      return Number.isFinite(ms) && ms >= localWindow.startMs && ms < localWindow.endMs;
    });
  }

  const events = rawEvents.map(stripPrivateStreamFields);
  const payload = { sport, count: events.length, events };

  cache.set(cacheKey, payload, EVENTS_TTL_MS);
  cache.setPublicCacheHeaders(res, false);
  return res.json(payload);
}

async function getEventDetail(req, res) {
  cache.setPrivateNoStore(res);
  const db = getDb();
  const [match, settings] = await Promise.all([
    db.collection("matches").findOne({ slug: req.params.slug }),
    db.collection("site_settings").findOne({ _id: "default" }),
  ]);
  const isAdmin = req.user?.role === "admin";

  if (!match || (!match.isPublished && !isAdmin)) {
    return res.status(404).json({ error: "Match not found" });
  }

  const allSources = Array.isArray(match.sources)
    ? match.sources.filter((s) => s && typeof s.url === "string" && s.url.trim())
    : match.embedUrl
      ? [{ label: "Server 1", url: match.embedUrl }]
      : [];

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

    if (!trialEnabled) {
      trial = {
        enabled: false,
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

      if (existingTrial) {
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
          canAccess = Boolean(isLive && allSources.length > 0 && remainingSeconds > 0);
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
      } else if (isLive && allSources.length > 0) {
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
        trial = {
          enabled: true,
          durationSeconds: trialSeconds,
          remainingSeconds: 0,
          used: false,
          expiresAt: null,
        };
        canAccess = false;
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
  await db.collection("matches").updateOne(
    { slug: req.params.slug },
    {
      $set: {
        sources: normalizedSources,
        embedUrl: normalizedSources[0].url,
        updatedAt: new Date(),
      },
    }
  );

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
      .find({ isHidden: { $ne: true }, $or: [{ name: regex }, { country: regex }] })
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
