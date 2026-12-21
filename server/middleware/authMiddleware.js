const { getDb } = require("../db/mongo");
const { verifyJwt } = require("../utils/jwt");

async function resolveSessionUser(req) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return null;

  const payload = verifyJwt(token);
  if (!payload?.jti || !payload?.email) return null;

  const db = getDb();
  const session = await db.collection("sessions").findOne({
    token: payload.jti,
    expiresAt: { $gt: new Date() },
  });
  if (!session) return null;

  const user = await db.collection("users").findOne({ email: payload.email });
  if (!user || user.isSuspended) return null;

  const isExpired = Boolean(
    user.planExpiresAt && new Date(user.planExpiresAt) <= new Date()
  );
  const hasActivePass = Boolean(user.hasPass && !isExpired);

  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role || "user",
    hasPass: hasActivePass,
    isExpired,
    isSuspended: Boolean(user.isSuspended),
    plan: user.plan || "Free",
    planExpiresAt: user.planExpiresAt || null,
    token,
  };
}

async function optionalAuth(req, _res, next) {
  try {
    req.user = await resolveSessionUser(req);
    next();
  } catch (err) {
    next(err);
  }
}

async function requireAuth(req, res, next) {
  try {
    const user = await resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: "Unauthenticated" });
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== "admin") {
    return res.status(403).json({ error: "Admin access required" });
  }
  return next();
}

module.exports = { optionalAuth, requireAuth, requireAdmin };
