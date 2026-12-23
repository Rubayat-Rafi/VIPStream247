const { getDb } = require("../db/mongo");
const { verifyJwt } = require("../utils/jwt");

async function buildResolvedUser(db, user) {
  const now = new Date();
  const ownExpired = Boolean(
    user.planExpiresAt && new Date(user.planExpiresAt) <= now
  );
  const ownActive = Boolean(user.hasPass && !ownExpired);

  const connections = Array.isArray(user.deviceConnection) ? user.deviceConnection : [];
  const sharedList = connections.filter((d) => d && d.sharedEmail);
  const mainLink = connections.find((d) => d && d.mainEmail);

  if (!ownActive && mainLink?.mainEmail) {
    const mainUser = await db
      .collection("users")
      .findOne({ email: String(mainLink.mainEmail).trim().toLowerCase() });
    const mainActive = Boolean(
      mainUser &&
        !mainUser.isSuspended &&
        mainUser.hasPass &&
        (!mainUser.planExpiresAt || new Date(mainUser.planExpiresAt) > now)
    );
    if (mainActive) {
      return {
        id: String(user._id),
        email: user.email,
        name: user.name,
        role: user.role || "user",
        hasPass: true,
        isExpired: false,
        isSuspended: Boolean(user.isSuspended),
        plan: mainUser.plan || "Shared Pass",
        planExpiresAt: mainUser.planExpiresAt || null,
        deviceLimit: 0,
        deviceConnection: [],
        isSharedAccess: true,
        sharedBy: mainUser.email,
        revenues: [],
        lastPayment: null,
      };
    }
  }

  const revenues = (Array.isArray(user.revenues) ? user.revenues : [])
    .filter((r) => r && typeof r === "object")
    .map((r) => ({
      amount: Number(r.amount) || 0,
      currency: r.currency || "USD",
      date: r.date || null,
      plan: r.plan || user.plan || "Pass",
      transactionId: r.transactionId || "",
    }))
    .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
    .slice(0, 20);

  return {
    id: String(user._id),
    email: user.email,
    name: user.name,
    role: user.role || "user",
    hasPass: ownActive,
    isExpired: ownExpired,
    isSuspended: Boolean(user.isSuspended),
    plan: user.plan || "Free",
    planExpiresAt: user.planExpiresAt || null,
    deviceLimit: ownActive ? Math.max(1, Number(user.deviceLimit) || 1) : 0,
    deviceConnection: sharedList,
    isSharedAccess: false,
    sharedBy: null,
    revenues,
    lastPayment: revenues[0] || null,
  };
}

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

  const resolved = await buildResolvedUser(db, user);
  return { ...resolved, token };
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

module.exports = { buildResolvedUser, optionalAuth, requireAuth, requireAdmin };
