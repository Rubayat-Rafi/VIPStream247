const PRESENCE_TTL_MS = 90 * 1000;
const MAX_NOTIFICATIONS = 200;

async function alertMissingServer() {
  // Missing-server notifications disabled; only signup/subscription/renew are recorded.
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
  {
    visitorId,
    clientId = "",
    user = null,
    path = "/",
    matchSlug = "",
    matchTitle = "",
    isWatching = false,
  }
) {
  const cleanId = String(visitorId || "").trim().slice(0, 80);
  if (!cleanId) return;

  const col = db.collection("live_presence");
  const cleanPath = String(path || "/").trim().slice(0, 120);
  if (cleanPath.startsWith("/dashboard")) {
    await col.deleteOne({ visitorId: cleanId });
    return;
  }

  const cleanClientId = String(clientId || "").trim().slice(0, 80);
  const displayName = user?.name || "Guest Visitor";
  const isGuest = !user;
  const cleanSlug = String(matchSlug || "").trim().slice(0, 140);
  const cleanTitle = String(matchTitle || "").trim().slice(0, 140);
  const watchingNow = Boolean(isWatching && cleanSlug);
  const now = new Date();

  await col.updateOne(
    { visitorId: cleanId },
    {
      $set: {
        visitorId: cleanId,
        clientId: cleanClientId,
        userId: user?.id ? String(user.id) : "",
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
        lastSeen: now,
      },
      $setOnInsert: { enteredAt: now },
    },
    { upsert: true }
  );
}

async function leavePresence(db, visitorId) {
  const cleanId = String(visitorId || "").trim().slice(0, 80);
  if (!cleanId) return;
  await db.collection("live_presence").deleteOne({ visitorId: cleanId });
}

async function getLivePresence(db) {
  const nowMs = Date.now();
  const cutoff = new Date(nowMs - PRESENCE_TTL_MS);
  const rawDocs = await db
    .collection("live_presence")
    .find({ lastSeen: { $gte: cutoff } })
    .toArray();

  const clientToUserKey = new Map();
  for (const doc of rawDocs) {
    if (doc.clientId && doc.userId) {
      clientToUserKey.set(doc.clientId, `u:${doc.userId}`);
    }
  }

  const merged = new Map();
  for (const doc of rawDocs) {
    const key = doc.userId
      ? `u:${doc.userId}`
      : (doc.clientId && clientToUserKey.get(doc.clientId)) ||
        (doc.clientId ? `c:${doc.clientId}` : `v:${doc.visitorId}`);
    const docLastSeenMs = new Date(doc.lastSeen).getTime();
    const existing = merged.get(key);

    if (!existing) {
      merged.set(key, {
        visitorId: key,
        userId: doc.userId || "",
        name: doc.name || "Guest Visitor",
        email: doc.email || "",
        isGuest: Boolean(doc.isGuest),
        hasPass: Boolean(doc.hasPass),
        role: doc.role || "guest",
        plan: doc.plan || (doc.isGuest ? "Guest" : "Free"),
        path: doc.path || "/",
        matchSlug: doc.isWatching ? doc.matchSlug || "" : "",
        matchTitle: doc.isWatching ? doc.matchTitle || "" : "",
        isWatching: Boolean(doc.isWatching),
        watchingLastSeen: doc.isWatching ? docLastSeenMs : 0,
        lastSeen: docLastSeenMs,
      });
      continue;
    }

    const preferNewIdentity = existing.isGuest && !doc.isGuest;
    if (preferNewIdentity) {
      existing.userId = doc.userId || "";
      existing.name = doc.name || existing.name;
      existing.email = doc.email || "";
      existing.isGuest = false;
      existing.hasPass = Boolean(doc.hasPass);
      existing.role = doc.role || "user";
      existing.plan = doc.plan || "Free";
    } else if (!existing.isGuest && !doc.isGuest && docLastSeenMs >= existing.lastSeen) {
      existing.name = doc.name || existing.name;
      existing.email = doc.email || existing.email;
      existing.hasPass = Boolean(doc.hasPass);
      existing.role = doc.role || existing.role;
      existing.plan = doc.plan || existing.plan;
    }

    if (doc.isWatching) {
      if (!existing.isWatching || docLastSeenMs >= existing.watchingLastSeen) {
        existing.isWatching = true;
        existing.matchSlug = doc.matchSlug || "";
        existing.matchTitle = doc.matchTitle || "";
        existing.path = doc.path || existing.path;
        existing.watchingLastSeen = docLastSeenMs;
      }
    } else if (!existing.isWatching && docLastSeenMs >= existing.lastSeen) {
      existing.path = doc.path || existing.path;
    }

    if (docLastSeenMs > existing.lastSeen) {
      existing.lastSeen = docLastSeenMs;
    }
  }

  const visitors = Array.from(merged.values())
    .map(({ watchingLastSeen: _w, userId: _u, ...rest }) => rest)
    .sort((a, b) => {
      if (a.isWatching !== b.isWatching) return b.isWatching - a.isWatching;
      return b.lastSeen - a.lastSeen;
    });

  const watchingCount = visitors.filter((v) => v.isWatching).length;
  const subscribedOnlineCount = visitors.filter((v) => v.hasPass).length;

  return {
    onlineCount: visitors.length,
    watchingCount,
    subscribedOnlineCount,
    serverTime: nowMs,
    visitors,
  };
}

module.exports = {
  recordNotification,
  alertMissingServer,
  pingPresence,
  leavePresence,
  getLivePresence,
};
