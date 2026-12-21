const stores = new Map();

function getClientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "");
  return fwd.split(",")[0].trim() || String(req.socket?.remoteAddress || "unknown");
}

function createRateLimiter({
  name = "default",
  windowMs = 60 * 1000,
  max = 60,
  maxEntries = 5000,
  message = "Too many requests. Please try again later.",
} = {}) {
  const hits = new Map();
  stores.set(name, hits);

  const pruneTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of hits.entries()) {
      if (now > entry.resetAt) hits.delete(k);
    }
  }, Math.max(30 * 1000, windowMs));
  if (typeof pruneTimer.unref === "function") pruneTimer.unref();

  return (req, res, next) => {
    const now = Date.now();
    const key = `${name}:${getClientIp(req)}`;
    let entry = hits.get(key);

    if (!entry || now > entry.resetAt) {
      if (hits.size >= maxEntries) {
        const firstKey = hits.keys().next().value;
        if (firstKey !== undefined) hits.delete(firstKey);
      }
      entry = { count: 1, resetAt: now + windowMs };
      hits.set(key, entry);
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({ error: message });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
