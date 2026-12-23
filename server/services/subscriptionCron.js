const cron = require("node-cron");
const { getDb } = require("../db/mongo");
const { sendExpiryReminderEmail } = require("../utils/sendSubscriptionEmail");

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_REMINDER_DAYS = [5, 2, 1];

async function getReminderThresholds() {
  let raw = "";
  try {
    const settings = await getDb()
      .collection("site_settings")
      .findOne({ _id: "default" }, { projection: { "smtpConfig.expiryReminderDays": 1 } });
    raw = String(settings?.smtpConfig?.expiryReminderDays || "").trim();
  } catch {
    // Fallback to env
  }
  if (!raw) raw = String(process.env.SUB_EXPIRY_REMINDER_DAYS || "").trim();
  if (!raw) return DEFAULT_REMINDER_DAYS;
  const parsed = raw
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => b - a);
  return parsed.length > 0 ? parsed : DEFAULT_REMINDER_DAYS;
}

/**
 * Expire users whose planExpiresAt has passed.
 */
async function expireDueSubscriptions(now = new Date()) {
  try {
    const db = getDb();
    const users = db.collection("users");

    const expiringWithConnections = await users
      .find(
        {
          hasPass: true,
          planExpiresAt: { $lte: now },
          "deviceConnection.0": { $exists: true },
        },
        { projection: { _id: 1, email: 1, deviceConnection: 1 } }
      )
      .toArray();

    for (const u of expiringWithConnections) {
      const sharedEmails = (u.deviceConnection || [])
        .map((d) => d?.sharedEmail)
        .filter(Boolean)
        .map((e) => String(e).toLowerCase());
      if (sharedEmails.length > 0) {
        await users.updateMany(
          { email: { $in: sharedEmails } },
          { $pull: { deviceConnection: { mainEmail: u.email } } }
        );
      }
      await users.updateOne(
        { _id: u._id },
        { $set: { deviceConnection: [] } }
      );
    }

    const result = await users.updateMany(
      {
        hasPass: true,
        planExpiresAt: { $lte: now },
      },
      {
        $set: {
          hasPass: false,
          updatedAt: now,
        },
      }
    );

    if (result.modifiedCount > 0) {
      console.log(
        `[subscriptionCron] Expired ${result.modifiedCount} user(s) @ ${now.toISOString()}`
      );
    }
  } catch (err) {
    console.error("[subscriptionCron] expireDueSubscriptions error:", err.message);
  }
}

/**
 * Send reminder emails before a user's subscription ends (e.g. 5, 2, 1 days left).
 * Atomically records each sent threshold in `notifiedDaysLeft` so duplicates never send.
 */
async function processSubscriptionExpiryReminders(now = new Date()) {
  try {
    const db = getDb();
    const users = db.collection("users");
    const thresholds = await getReminderThresholds();
    if (!thresholds.length) return;

    const maxThreshold = thresholds[0];
    const horizon = new Date(now.getTime() + maxThreshold * ONE_DAY_MS);

    const expiringUsers = await users
      .find({
        hasPass: true,
        planExpiresAt: { $gt: now, $lte: horizon },
      })
      .project({
        name: 1,
        email: 1,
        plan: 1,
        planExpiresAt: 1,
        notifiedDaysLeft: 1,
      })
      .toArray();

    for (const user of expiringUsers) {
      const endDate = new Date(user.planExpiresAt);
      const daysLeft = Math.ceil((endDate.getTime() - now.getTime()) / ONE_DAY_MS);
      if (daysLeft <= 0) continue;

      const alreadyNotified = Array.isArray(user.notifiedDaysLeft)
        ? user.notifiedDaysLeft.map(Number)
        : [];

      const eligible = thresholds
        .filter((t) => daysLeft <= t && !alreadyNotified.includes(t))
        .sort((a, b) => a - b);

      const thresholdToSend = eligible[0];
      if (!thresholdToSend) continue;

      const claim = await users.updateOne(
        {
          _id: user._id,
          notifiedDaysLeft: { $ne: thresholdToSend },
        },
        { $addToSet: { notifiedDaysLeft: thresholdToSend } }
      );
      if (claim.modifiedCount === 0) continue;

      sendExpiryReminderEmail(user, daysLeft, endDate).catch((err) =>
        console.error(
          `[subscriptionCron] Expiry reminder email failed for ${user.email}:`,
          err.message
        )
      );
    }
  } catch (err) {
    console.error("[subscriptionCron] processSubscriptionExpiryReminders error:", err.message);
  }
}

let started = false;
function startSubscriptionCron(options = {}) {
  if (started) return;
  started = true;

  const timezone = options.timezone || "Asia/Dhaka";

  // Every 5 minutes: expire elapsed subscriptions
  cron.schedule(
    "*/5 * * * *",
    () => {
      expireDueSubscriptions(new Date());
    },
    { timezone }
  );

  // Every hour at :05: send pre-expiry reminder emails
  cron.schedule(
    "5 * * * *",
    () => {
      processSubscriptionExpiryReminders(new Date());
    },
    { timezone }
  );

  console.log(`[subscriptionCron] Scheduled expiry check & reminder emails (tz: ${timezone})`);
}

module.exports = {
  startSubscriptionCron,
  expireDueSubscriptions,
  processSubscriptionExpiryReminders,
};
