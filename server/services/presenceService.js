const PRESENCE_TTL_MS = 45 * 1000;
const MISSING_SERVER_COOLDOWN_MS = 30 * 60 * 1000;
const MAX_NOTIFICATIONS = 200;

const activeVisitors = new Map();
const missingServerAlerts = new Map();

async function alertMissingServer(db, match) {
  const slug = String(match?.slug || "").trim();
  if (!slug) return;
  const nowMs = Date.now();
  const last = missingServerAlerts.get(slug) || 0;
  if (nowMs - last < MISSING_SERVER_COOLDOWN_MS) return;

  missingServerAlerts.set(slug, nowMs);
  await recordNotification(db, {
    type: "missing_server",
    title: "Live Match Missing Server",
    message: `${match.strEvent || slug} is LIVE now but has no stream server added!`,
    meta: { matchSlug: slug, sport: match.sport || "", strEvent: match.strEvent || slug },
  });
}

function pruneVisitors(nowMs = Date.now()) {
  for (const [id, entry] of activeVisitors.entries()) {
    if (nowMs - entry.lastSeen > PRESENCE_TTL_MS) {
      activeVisitors.delete(id);
    }
  }
}

async function recordNotification(db, { type, title, message, meta = {} }) {
  try {
    const col = db.collection("notifications");
    await col.insertOne({
      type: String(type || "info"),
      title: String(title || "Notification"),
      message: String(message || ""),
      meta,
      read: false,
      createdAt: new Date(),
    });

    const count = await col.estimatedDocumentCount();
    if (count > MAX_NOTIFICATIONS) {
      const oldest = await col
        .find({}, { projection: { _id: 1 } })
        .sort({ createdAt: -1 })
        .skip(MAX_NOTIFICATIONS)
        .toArray();
      if (oldest.length > 0) {
        await col.deleteMany({ _id: { $in: oldest.map((o) => o._id) } });
      }
    }
  } catch (err) {
    console.warn("Notification record error:", err.message);
  }
}

async function pingPresence(
  db,
  { visitorId, user = null, path = "/", matchSlug = "", matchTitle = "", isWatching = false }
) {
  const cleanId = String(visitorId || "").trim().slice(0, 80);
  if (!cleanId) return;

  const cleanPath = String(path || "/").trim().slice(0, 120);
  if (cleanPath.startsWith("/dashboard")) return;

  const nowMs = Date.now();
  pruneVisitors(nowMs);

  const prev = activeVisitors.get(cleanId);
  const displayName = user?.name || "Guest Visitor";
  const isGuest = !user;
  const cleanSlug = String(matchSlug || "").trim().slice(0, 140);
  const cleanTitle = String(matchTitle || "").trim().slice(0, 140);
  const watchingNow = Boolean(isWatching && cleanSlug);

  if (!prev) {
    if (user?.role !== "admin") {
      await recordNotification(db, {
        type: "visit",
        title: isGuest ? "New Guest Entered" : "User Entered Site",
        message: isGuest
          ? `A guest visitor opened ${cleanPath}`
          : `${user.name} (${user.email}) entered ${cleanPath}`,
        meta: { path: cleanPath, userId: user?.id || null, isGuest },
      });
    }
  } else if (watchingNow && (!prev.isWatching || prev.matchSlug !== cleanSlug)) {
    if (user?.role !== "admin") {
      await recordNotification(db, {
        type: "watching",
        title: "Live Stream Viewer",
        message: `${displayName} started watching ${cleanTitle || cleanSlug}`,
        meta: { matchSlug: cleanSlug, matchTitle: cleanTitle, userId: user?.id || null, isGuest },
      });
    }
  }

  activeVisitors.set(cleanId, {
    visitorId: cleanId,
    name: displayName,
    email: user?.email || "",
    isGuest,
    hasPass: Boolean(user?.hasPass),
    role: user?.role || "guest",
    plan: user?.plan || (isGuest ? "Guest" : "Free"),
    path: cleanPath,
    matchSlug: watchingNow ? cleanSlug : "",
    matchTitle: watchingNow ? cleanTitle : "",
    isWatching: watchingNow,
    enteredAt: prev?.enteredAt || nowMs,
    lastSeen: nowMs,
  });
}

function getLivePresence() {
  pruneVisitors();
  const visitors = Array.from(activeVisitors.values()).sort((a, b) => {
    if (a.isWatching !== b.isWatching) return b.isWatching - a.isWatching;
    return b.lastSeen - a.lastSeen;
  });

  const watchingCount = visitors.filter((v) => v.isWatching).length;
  const subscribedOnlineCount = visitors.filter((v) => v.hasPass).length;

  return {
    onlineCount: visitors.length,
    watchingCount,
    subscribedOnlineCount,
    visitors,
  };
}

module.exports = {
  recordNotification,
  alertMissingServer,
  pingPresence,
  getLivePresence,
};
