const MAX_ENTRIES = 500;

const store = new Map();
let hits = 0;
let misses = 0;

function get(key) {
  const entry = store.get(key);
  if (!entry) {
    misses += 1;
    return undefined;
  }
  if (Date.now() >= entry.expiresAt) {
    store.delete(key);
    misses += 1;
    return undefined;
  }
  hits += 1;
  return entry.value;
}

function set(key, value, ttlMs) {
  if (store.has(key)) {
    store.delete(key);
  } else if (store.size >= MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey !== undefined) {
      store.delete(oldestKey);
    }
  }
  store.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
  return value;
}

function invalidatePrefix(prefix) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

function invalidateAll() {
  store.clear();
}

function stats() {
  return { size: store.size, hits, misses };
}

function setPublicCacheHeaders(res, isHit) {
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader("X-Cache", isHit ? "HIT" : "MISS");
}

function setPrivateNoStore(res) {
  res.setHeader("Cache-Control", "private, no-store");
}

module.exports = {
  get,
  set,
  invalidatePrefix,
  invalidateAll,
  stats,
  setPublicCacheHeaders,
  setPrivateNoStore,
};
