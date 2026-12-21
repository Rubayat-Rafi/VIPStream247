const { getDb, hashPassword, verifyPassword } = require("../db/mongo");
const { signJwt, verifyJwt } = require("../utils/jwt");
const { recordNotification } = require("../services/presenceService");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isPassActive(user) {
  return Boolean(
    user?.hasPass && (!user?.planExpiresAt || new Date(user.planExpiresAt) > new Date())
  );
}

function isPassExpired(user) {
  return Boolean(user?.planExpiresAt && new Date(user.planExpiresAt) <= new Date());
}

async function me(req, res) {
  const { token: _t, ...user } = req.user;
  return res.json({ user });
}

async function login(req, res) {
  const { email, password } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail || !password || String(password).length > 128) {
    return res.status(400).json({ error: "Valid email and password are required" });
  }

  const db = getDb();
  const user = await db.collection("users").findOne({ email: normalizedEmail });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }
  if (user.isSuspended) {
    return res
      .status(403)
      .json({ error: "Your account has been suspended. Please contact support." });
  }

  const { token, jti, expiresAt } = signJwt({
    sub: String(user._id),
    email: user.email,
    role: user.role || "user",
  });
  await db.collection("sessions").insertOne({
    token: jti,
    userId: user._id,
    email: user.email,
    createdAt: new Date(),
    expiresAt,
  });

  return res.json({
    token,
    user: {
      id: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role || "user",
      hasPass: isPassActive(user),
      isExpired: isPassExpired(user),
      isSuspended: Boolean(user.isSuspended),
      plan: user.plan || "Free",
      planExpiresAt: user.planExpiresAt || null,
    },
  });
}

async function register(req, res) {
  const { email, password, name } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail || !EMAIL_RE.test(normalizedEmail) || normalizedEmail.length > 160) {
    return res.status(400).json({ error: "A valid email address is required" });
  }
  if (!password || String(password).length < 6 || String(password).length > 128) {
    return res.status(400).json({ error: "Password must be 6–128 characters" });
  }

  const db = getDb();
  const existing = await db.collection("users").findOne({ email: normalizedEmail });
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const newUserDoc = {
    email: normalizedEmail,
    name: (name?.trim() || normalizedEmail.split("@")[0]).slice(0, 80),
    passwordHash: hashPassword(password),
    role: "user",
    hasPass: false,
    plan: "Free",
    planExpiresAt: null,
    createdAt: new Date(),
  };

  const insertResult = await db.collection("users").insertOne(newUserDoc);
  const { token, jti, expiresAt } = signJwt({
    sub: String(insertResult.insertedId),
    email: newUserDoc.email,
    role: newUserDoc.role,
  });

  await db.collection("sessions").insertOne({
    token: jti,
    userId: insertResult.insertedId,
    email: newUserDoc.email,
    createdAt: new Date(),
    expiresAt,
  });

  await recordNotification(db, {
    type: "register",
    title: "New User Registered",
    message: `${newUserDoc.name} (${newUserDoc.email}) created an account.`,
    meta: { userId: String(insertResult.insertedId), email: newUserDoc.email },
  });

  return res.status(201).json({
    token,
    user: {
      id: String(insertResult.insertedId),
      email: newUserDoc.email,
      name: newUserDoc.name,
      role: newUserDoc.role,
      hasPass: newUserDoc.hasPass,
      isExpired: false,
      isSuspended: false,
      plan: newUserDoc.plan,
      planExpiresAt: null,
    },
  });
}

async function logout(req, res) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  if (token) {
    const payload = verifyJwt(token);
    const sessionKey = payload?.jti || token;
    await getDb().collection("sessions").deleteOne({ token: sessionKey });
  }
  return res.json({ ok: true });
}

async function recordPlanClick(req, res) {
  const { planId, planName, offerId, price, a, aff_sub3 } = req.body || {};
  await getDb()
    .collection("users")
    .updateOne(
      { email: req.user.email },
      {
        $set: {
          lastSelectedPlan: {
            planId: String(planId || ""),
            planName: String(planName || ""),
            offerId: String(offerId || ""),
            price: price !== undefined && price !== null ? Number(price) : null,
            a: String(a || ""),
            aff_sub3: String(aff_sub3 || ""),
            clickedAt: new Date(),
          },
        },
      }
    );

  await recordNotification(getDb(), {
    type: "plan_click",
    title: "Plan Checkout Clicked",
    message: `${req.user.name} (${req.user.email}) clicked ${planName || "a plan"}.`,
    meta: {
      email: req.user.email,
      planName: String(planName || ""),
      price: price !== undefined && price !== null ? Number(price) : null,
    },
  });

  return res.json({ ok: true });
}

module.exports = {
  me,
  login,
  register,
  logout,
  recordPlanClick,
};
