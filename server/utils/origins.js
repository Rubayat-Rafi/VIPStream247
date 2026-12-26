const STATIC_ORIGINS = [
  // "http://localhost:5173",
  // "http://localhost:5174",
  "https://v2.streamhub247.com",
  "http://viaplaycast.com",
  "https://viaplaycast.com",
  "http://www.viaplaycast.com",
  "https://www.viaplaycast.com",
];

let dynamicOrigins = [];

function normalizeOriginList(input) {
  const arr = Array.isArray(input)
    ? input
    : typeof input === "string"
      ? input.split(/[\n,]+/)
      : [];
  return Array.from(
    new Set(
      arr
        .map((o) => String(o || "").trim().replace(/\/+$/, ""))
        .filter(Boolean)
    )
  );
}

function setDynamicOrigins(list) {
  dynamicOrigins = normalizeOriginList(list);
}

function getAllowedOrigins() {
  const envOrigins = String(process.env.CLIENT_URL || "").split(",");
  return Array.from(
    new Set(
      [...STATIC_ORIGINS, ...envOrigins, ...dynamicOrigins]
        .map((o) => String(o || "").trim().replace(/\/+$/, ""))
        .filter(Boolean)
    )
  );
}

module.exports = {
  normalizeOriginList,
  setDynamicOrigins,
  getAllowedOrigins,
};
