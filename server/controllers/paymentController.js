const crypto = require("crypto");
const { getDb } = require("../db/mongo");
const cache = require("../utils/cache");
const { recordNotification } = require("../services/presenceService");
const { sendSubscriptionEmail } = require("../utils/sendSubscriptionEmail");

function secretsEqual(a, b) {
  const hashA = crypto.createHash("sha256").update(String(a)).digest();
  const hashB = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function resolvePlanFromCatalog(plans, { lastSelectedPlan, plan, offerId, amount, existingPlanName }) {
  if (!Array.isArray(plans) || plans.length === 0) return null;

  const findById = (val) =>
    val ? plans.find((p) => String(p.id).toLowerCase() === String(val).trim().toLowerCase()) : null;
  const findByOfferId = (val) =>
    val ? plans.find((p) => p.offerId && String(p.offerId).trim() === String(val).trim()) : null;
  const findByName = (val) =>
    val ? plans.find((p) => String(p.name || "").trim().toLowerCase() === String(val).trim().toLowerCase()) : null;
  const findByPrice = (val) => {
    const num = Number(val);
    if (!Number.isFinite(num) || num <= 0) return null;
    const matches = plans
      .filter((p) => Math.abs(Number(p.price) - num) < 0.01)
      .sort((a, b) => (Number(b.durationDays) || 0) - (Number(a.durationDays) || 0));
    return matches[0] || null;
  };

  // 1. Prefer the plan the user actually clicked on the pricing page
  if (lastSelectedPlan) {
    const fromClick =
      findById(lastSelectedPlan.planId) ||
      findByOfferId(lastSelectedPlan.offerId) ||
      findByName(lastSelectedPlan.planName) ||
      findByPrice(lastSelectedPlan.price);
    if (fromClick) return fromClick;
  }

  // 2. Match explicit webhook body hints (plan id/name, offerId, amount)
  const fromBody =
    findById(plan) ||
    findByName(plan) ||
    findByOfferId(offerId) ||
    findByPrice(amount);
  if (fromBody) return fromBody;

  // 3. Fallback for renewals without a new click: user's existing plan name
  if (existingPlanName) {
    const fromExisting = findByName(existingPlanName);
    if (fromExisting) return fromExisting;
  }

  // 4. Final fallback: MOST POPULAR plan or first plan
  return (
    plans.find((p) => String(p.badge || "").toUpperCase() === "MOST POPULAR") ||
    plans[0] ||
    null
  );
}

async function offerWebhook(req, res) {
  cache.setPrivateNoStore(res);

  try {
    const configuredSecret = String(process.env.WEBHOOK_SECRET || "").trim();
    if (configuredSecret) {
      const provided =
        String(req.headers["x-webhook-secret"] || "").trim() ||
        String(req.query.secret || "").trim();
      if (!provided || !secretsEqual(provided, configuredSecret)) {
        return res.status(401).json({ success: false, message: "Invalid webhook secret" });
      }
    }

    const { email, transactionId, plan, offerId, amount } = req.body || {};
    const normalizedEmail = String(email || "").trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "Missing required field: email",
      });
    }

    const db = getDb();
    const users = db.collection("users");
    const pricingPlan = db.collection("pricingplans");
    const selectedPlans = db.collection("selectedPlans");

    const user = await users.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const cleanTxnId = transactionId ? String(transactionId).trim() : "";

    // Idempotency check: prevent duplicate webhook processing for the same transactionId
    if (
      cleanTxnId &&
      Array.isArray(user.revenues) &&
      user.revenues.some((r) => r.transactionId === cleanTxnId)
    ) {
      return res.status(200).json({
        success: true,
        message: "Duplicate webhook ignored; transaction already processed",
      });
    }

    const [selection, pricingDocs, settings] = await Promise.all([
      selectedPlans.findOne({ email: normalizedEmail }),
      pricingPlan.find({}).sort({ order: 1, _id: 1 }).toArray(),
      db.collection("site_settings").findOne({ _id: "default" }),
    ]);
    const plans =
      pricingDocs.length > 0
        ? pricingDocs
        : Array.isArray(settings?.pricingPlans)
          ? settings.pricingPlans
          : [];

    const matchedPlan = resolvePlanFromCatalog(plans, {
      lastSelectedPlan: selection || user.lastSelectedPlan,
      plan,
      offerId,
      amount,
      existingPlanName: user.plan,
    });

    if (!matchedPlan) {
      return res.status(404).json({
        success: false,
        message: "No pricing plans configured in site settings",
      });
    }

    const now = new Date();
    const durationDays = Number(matchedPlan.durationDays) || 30;
    const isCurrentlyActive = Boolean(
      user.hasPass && user.planExpiresAt && new Date(user.planExpiresAt) > now
    );
    const baseMs = isCurrentlyActive
      ? new Date(user.planExpiresAt).getTime()
      : now.getTime();
    const newExpiresAt = new Date(baseMs + durationDays * 24 * 60 * 60 * 1000);
    const incomingDeviceLimit = Math.max(1, Number(matchedPlan.deviceLimit) || 1);
    const deviceLimit = isCurrentlyActive
      ? Math.max(Number(user.deviceLimit) || 1, incomingDeviceLimit)
      : incomingDeviceLimit;
    const finalAmount =
      amount !== undefined &&
      amount !== null &&
      String(amount).trim() !== "" &&
      Number.isFinite(Number(amount))
        ? Number(amount)
        : Number(matchedPlan.price) || 0;

    const newRevenue = {
      amount: finalAmount,
      currency: "USD",
      date: now,
      plan: matchedPlan.name,
      planId: matchedPlan.id || "",
      transactionId: cleanTxnId || `OFFER-${Date.now()}`,
      grantedBy: "offer-webhook",
    };

    const updateFilter = {
      email: normalizedEmail,
      ...(cleanTxnId ? { "revenues.transactionId": { $ne: cleanTxnId } } : {}),
    };

    const updateResult = await users.updateOne(updateFilter, {
      $set: {
        hasPass: true,
        plan: matchedPlan.name,
        planExpiresAt: newExpiresAt,
        deviceLimit,
        notifiedDaysLeft: [],
        updatedAt: now,
      },
      $push: { revenues: newRevenue },
      $unset: { lastSelectedPlan: "" },
    });

    if (updateResult.modifiedCount !== 1) {
      if (cleanTxnId) {
        return res.status(200).json({
          success: true,
          message: "Duplicate webhook ignored; transaction already processed",
        });
      }
      return res.status(500).json({
        success: false,
        message: "Failed to update subscription",
      });
    }

    if (selection) {
      await selectedPlans.deleteOne({ email: normalizedEmail }).catch(() => {});
    }

    sendSubscriptionEmail(
      user,
      {
        ...matchedPlan,
        offerPrice: finalAmount,
        duration: durationDays,
        deviceLimit,
      },
      newExpiresAt
    ).catch((err) => {
      console.error("Brevo subscription email error:", err?.message || err);
    });

    const isRenewal =
      Boolean(Array.isArray(user.revenues) && user.revenues.length > 0) ||
      Boolean(user.planExpiresAt);
    const who = user.name || user.email;

    recordNotification(db, {
      type: "subscribed",
      title: isRenewal ? "Subscription Renewed (Webhook)" : "New Subscription (Webhook)",
      message: `${who} ${isRenewal ? "renewed" : "subscribed to"} ${matchedPlan.name} ($${finalAmount.toFixed(
        2
      )}) via webhook.`,
      meta: {
        email: normalizedEmail,
        plan: matchedPlan.name,
        amount: finalAmount,
        transactionId: newRevenue.transactionId,
      },
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: "Subscription activated via offer webhook",
      plan: matchedPlan.name,
      durationDays,
      planExpiresAt: newExpiresAt,
    });
  } catch (error) {
    console.error("offerWebhook error:", error);
    return res.status(500).json({ success: false, message: "Server error" });
  }
}

module.exports = {
  offerWebhook,
};
