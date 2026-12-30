const crypto = require("crypto");
const { getDb, hashPassword, verifyPassword } = require("../db/mongo");
const { signJwt, verifyJwt } = require("../utils/jwt");
const { buildResolvedUser } = require("../middleware/authMiddleware");
const { recordNotification } = require("../services/presenceService");
const {
  getBrandConfig,
  sendPasswordResetEmail,
} = require("../utils/sendSubscriptionEmail");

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
  if (!normalizedEmail || typeof password !== "string" || !password || password.length > 128) {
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
  await db.collection("sessions").updateOne(
    { email: user.email },
    {
      $set: {
        token: jti,
        userId: user._id,
        email: user.email,
        createdAt: new Date(),
        expiresAt,
      },
    },
    { upsert: true }
  );

  const resolvedUser = await buildResolvedUser(db, user);

  return res.json({
    token,
    user: resolvedUser,
  });
}

async function register(req, res) {
  const { email, password, name } = req.body || {};
  const normalizedEmail = String(email || "").trim().toLowerCase();
  if (!normalizedEmail || !EMAIL_RE.test(normalizedEmail) || normalizedEmail.length > 160) {
    return res.status(400).json({ error: "A valid email address is required" });
  }
  if (typeof password !== "string" || password.length < 6 || password.length > 128) {
    return res.status(400).json({ error: "Password must be 6–128 characters" });
  }

  const db = getDb();
  const existing = await db.collection("users").findOne({ email: normalizedEmail });
  if (existing) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const safeName = typeof name === "string" ? name.trim() : "";
  const newUserDoc = {
    email: normalizedEmail,
    name: (safeName || normalizedEmail.split("@")[0]).slice(0, 80),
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

  await db.collection("sessions").updateOne(
    { email: newUserDoc.email },
    {
      $set: {
        token: jti,
        userId: insertResult.insertedId,
        email: newUserDoc.email,
        createdAt: new Date(),
        expiresAt,
      },
    },
    { upsert: true }
  );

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
      deviceLimit: 0,
      deviceConnection: [],
      isSharedAccess: false,
      sharedBy: null,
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
  const { planId, planName, offerId, price, a, aff_sub3, pid, sub1, sub2, sub3, clickid } =
    req.body || {};
  const db = getDb();
  const normalizedEmail = String(req.user.email || "").trim().toLowerCase();
  const now = new Date();

  const pricingCol = db.collection("pricingplans");
  const matchedPlan = planId
    ? await pricingCol.findOne({ id: String(planId).trim() })
    : null;

  const selectionDoc = {
    email: normalizedEmail,
    planId: String(planId || ""),
    planName: matchedPlan?.name || String(planName || ""),
    offerId: String(offerId || matchedPlan?.offerId || ""),
    price:
      price !== undefined && price !== null
        ? Number(price)
        : matchedPlan?.price !== undefined
          ? Number(matchedPlan.price)
          : null,
    a: String(a || ""),
    aff_sub3: String(aff_sub3 || ""),
    pid: String(pid || ""),
    sub1: String(sub1 || ""),
    sub2: String(sub2 || ""),
    sub3: String(sub3 || ""),
    clickid: String(clickid || ""),
    clickedAt: now,
  };

  await Promise.all([
    db.collection("selectedPlans").updateOne(
      { email: normalizedEmail },
      { $set: selectionDoc },
      { upsert: true }
    ),
    db.collection("users").updateOne(
      { email: normalizedEmail },
      {
        $set: {
          lastSelectedPlan: selectionDoc,
        },
      }
    ),
  ]);

  return res.json({ ok: true });
}

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

async function forgotPassword(req, res) {
  const normalizedEmail = String(req.body?.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(normalizedEmail)) {
    return res.status(400).json({ error: "Please enter a valid email address" });
  }

  const db = getDb();
  const user = await db.collection("users").findOne({ email: normalizedEmail });

  if (user && !user.isSuspended) {
    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const now = new Date();
    const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);

    await db.collection("password_resets").deleteMany({ email: normalizedEmail });
    await db.collection("password_resets").insertOne({
      email: normalizedEmail,
      tokenHash,
      createdAt: now,
      expiresAt,
    });

    const { siteUrl } = await getBrandConfig();
    const resetUrl = `${siteUrl}/auth/reset?token=${encodeURIComponent(rawToken)}`;

    sendPasswordResetEmail(user, resetUrl).catch((err) => {
      console.error("Brevo password reset email error:", err?.message || err);
    });
  }

  return res.json({
    ok: true,
    message: "If an account exists for that email, a reset link has been sent.",
  });
}

async function resetPassword(req, res) {
  const rawToken = String(req.body?.token || "").trim();
  const newPassword = String(req.body?.password || "");

  if (!rawToken) {
    return res.status(400).json({ error: "Reset token is required" });
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    return res.status(400).json({ error: "Password must be 6–128 characters" });
  }

  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const db = getDb();
  const resetDoc = await db.collection("password_resets").findOneAndDelete({
    tokenHash,
    expiresAt: { $gt: new Date() },
  });

  if (!resetDoc) {
    return res.status(400).json({ error: "Reset link is invalid or has expired." });
  }

  await Promise.all([
    db.collection("users").updateOne(
      { email: resetDoc.email },
      {
        $set: {
          passwordHash: hashPassword(newPassword),
          updatedAt: new Date(),
        },
      }
    ),
    db.collection("sessions").deleteMany({ email: resetDoc.email }),
  ]);

  return res.json({
    ok: true,
    message: "Password updated successfully. You can now sign in.",
  });
}

async function updateProfile(req, res) {
  const cleanName = String(req.body?.name || "").trim().slice(0, 80);
  if (!cleanName) {
    return res.status(400).json({ error: "Name cannot be empty" });
  }

  const db = getDb();
  const updated = await db.collection("users").findOneAndUpdate(
    { email: req.user.email },
    { $set: { name: cleanName, updatedAt: new Date() } },
    { returnDocument: "after", projection: { passwordHash: 0 } }
  );
  if (!updated) {
    return res.status(404).json({ error: "User not found" });
  }

  const resolvedUser = await buildResolvedUser(db, updated);

  return res.json({
    ok: true,
    user: resolvedUser,
  });
}

async function changePassword(req, res) {
  const currentPassword = String(req.body?.currentPassword || "");
  const newPassword = String(req.body?.newPassword || "");

  if (!currentPassword) {
    return res.status(400).json({ error: "Current password is required" });
  }
  if (newPassword.length < 6 || newPassword.length > 128) {
    return res.status(400).json({ error: "New password must be 6–128 characters" });
  }

  const db = getDb();
  const user = await db.collection("users").findOne({ email: req.user.email });
  if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
    return res.status(401).json({ error: "Current password is incorrect" });
  }

  await db.collection("users").updateOne(
    { _id: user._id },
    {
      $set: {
        passwordHash: hashPassword(newPassword),
        updatedAt: new Date(),
      },
    }
  );
  if (req.tokenId) {
    await db.collection("sessions").deleteMany({
      email: user.email,
      token: { $ne: req.tokenId },
    });
  }

  return res.json({ ok: true, message: "Password updated successfully." });
}

async function addSharedDevice(req, res) {
  const sharedEmail = String(req.body?.email || "").trim().toLowerCase();
  if (!sharedEmail || !EMAIL_RE.test(sharedEmail)) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }
  if (sharedEmail === req.user.email) {
    return res.status(400).json({ error: "You cannot add your own email." });
  }

  const db = getDb();
  const usersCol = db.collection("users");
  const now = new Date();
  const mainUser = await usersCol.findOne({ email: req.user.email });
  const ownActive = Boolean(
    mainUser &&
      mainUser.hasPass &&
      (!mainUser.planExpiresAt || new Date(mainUser.planExpiresAt) > now)
  );
  if (!ownActive) {
    return res
      .status(403)
      .json({ error: "An active subscription is required to share devices." });
  }

  const limit = Math.max(1, Number(mainUser.deviceLimit) || 1);
  const maxShared = Math.max(0, limit - 1);
  if (maxShared === 0) {
    return res.status(400).json({
      error: "Your current plan only supports 1 device. Upgrade to share with more devices.",
    });
  }

  const sharedEntries = (Array.isArray(mainUser.deviceConnection)
    ? mainUser.deviceConnection
    : []
  ).filter((d) => d && d.sharedEmail);

  if (sharedEntries.some((d) => String(d.sharedEmail).toLowerCase() === sharedEmail)) {
    return res.status(400).json({ error: "This email is already added to your devices." });
  }

  if (sharedEntries.length >= maxShared) {
    return res.status(400).json({
      error: `Device limit reached (${limit} total devices including you).`,
    });
  }

  const targetUser = await usersCol.findOne({ email: sharedEmail });
  if (!targetUser) {
    return res.status(404).json({
      error: "No registered account found with that email. Ask them to sign up first.",
    });
  }
  if (targetUser.isSuspended) {
    return res.status(400).json({ error: "That account is suspended." });
  }

  const alreadyLinked = (Array.isArray(targetUser.deviceConnection)
    ? targetUser.deviceConnection
    : []
  ).some((d) => d && d.mainEmail);
  if (alreadyLinked) {
    return res
      .status(400)
      .json({ error: "This account is already linked to another shared subscription." });
  }

  const entryTime = new Date();
  await Promise.all([
    usersCol.updateOne(
      { _id: mainUser._id },
      { $push: { deviceConnection: { sharedEmail, createdAt: entryTime } } }
    ),
    usersCol.updateOne(
      { _id: targetUser._id },
      { $push: { deviceConnection: { mainEmail: mainUser.email, createdAt: entryTime } } }
    ),
  ]);

  const updatedMain = await usersCol.findOne({ _id: mainUser._id });
  return res.status(201).json({
    ok: true,
    message: "Device added successfully.",
    user: await buildResolvedUser(db, updatedMain),
  });
}

async function removeSharedDevice(req, res) {
  const sharedEmail = String(req.body?.email || req.query?.email || "")
    .trim()
    .toLowerCase();
  if (!sharedEmail) {
    return res.status(400).json({ error: "Email is required" });
  }

  const db = getDb();
  const usersCol = db.collection("users");
  await Promise.all([
    usersCol.updateOne(
      { email: req.user.email },
      { $pull: { deviceConnection: { sharedEmail } } }
    ),
    usersCol.updateOne(
      { email: sharedEmail },
      { $pull: { deviceConnection: { mainEmail: req.user.email } } }
    ),
  ]);

  const updatedMain = await usersCol.findOne({ email: req.user.email });
  return res.json({
    ok: true,
    message: "Device removed.",
    user: updatedMain ? await buildResolvedUser(db, updatedMain) : null,
  });
}

module.exports = {
  me,
  login,
  register,
  logout,
  recordPlanClick,
  forgotPassword,
  resetPassword,
  updateProfile,
  changePassword,
  addSharedDevice,
  removeSharedDevice,
};
