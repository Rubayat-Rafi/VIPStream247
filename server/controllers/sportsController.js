const { getDb } = require("../db/mongo");
const cache = require("../utils/cache");

const CATALOG_TTL_MS = 5 * 60 * 1000;

async function getSports(_req, res) {
  const cacheKey = "sports:all";
  const cached = cache.get(cacheKey);
  if (cached !== undefined) {
    cache.setPublicCacheHeaders(res, true);
    return res.json(cached);
  }

  const sports = await getDb()
    .collection("sports")
    .find({ isHidden: { $ne: true } })
    .sort({ order: 1, name: 1 })
    .toArray();
  const payload = { sports };
  cache.set(cacheKey, payload, CATALOG_TTL_MS);
  cache.setPublicCacheHeaders(res, false);
  return res.json(payload);
}

async function getLeagues(req, res) {
  const sport = String(req.query.sport || "soccer");
  const cacheKey = `leagues:${sport}`;
  const cached = cache.get(cacheKey);
  if (cached !== undefined) {
    cache.setPublicCacheHeaders(res, true);
    return res.json(cached);
  }

  const leagueQuery =
    sport && sport !== "all"
      ? { sport, isHidden: { $ne: true } }
      : { isHidden: { $ne: true } };
  const leagues = await getDb().collection("leagues").find(leagueQuery).toArray();

  const topLeagues = leagues
    .filter((l) => typeof l.topRank === "number")
    .sort((a, b) => a.topRank - b.topRank);

  const countryMap = new Map();
  for (const league of leagues) {
    const country = league.country || "International";
    if (!countryMap.has(country)) countryMap.set(country, []);
    countryMap.get(country).push(league);
  }

  const countries = Array.from(countryMap.entries())
    .map(([country, items]) => ({ country, count: items.length, leagues: items }))
    .sort((a, b) => a.country.localeCompare(b.country));

  const payload = {
    sport,
    total: leagues.length,
    topLeagues,
    countries,
    leagues,
  };
  cache.set(cacheKey, payload, CATALOG_TTL_MS);
  cache.setPublicCacheHeaders(res, false);
  return res.json(payload);
}

module.exports = {
  getSports,
  getLeagues,
};
