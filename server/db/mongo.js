const { MongoClient } = require("mongodb");
const crypto = require("crypto");
const { setDynamicOrigins } = require("../utils/origins");
const { setSportsApiConfig } = require("../services/sportsdb");

const MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017";
const DB_NAME = process.env.MONGO_DB || "centgo_iptv";

let client;
let db;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, key] = stored.split(":");
  const keyBuf = Buffer.from(key, "hex");
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

async function seedInitialData(database) {
  const settingsCol = database.collection("site_settings");
  const existingSettings = await settingsCol.findOne({ _id: "default" });
  const defaultAffiliateConfig = {
    provider: "o18a",
    affiliateBase: "",
    affiliateM: "",
    defaultAffiliateA: "",
    defaultOfferId: "21965449",
    affshubBase: "https://go.affshub.com/go.php",
    affshubOid: "200",
    defaultPid: "",
    defaultSub1: "",
    defaultSub2: "",
    defaultSub3: "",
    customTemplate: "",
  };
  const defaultTrialConfig = {
    enabled: true,
    durationSeconds: 60,
  };
  const defaultThemeColors = {
    accentColor: "#16c75a",
    accentHoverColor: "#19d863",
    darkBgPrimary: "#0b0f17",
    darkBgSurface: "#11151e",
    lightBgPrimary: "#f8fafc",
    lightBgSurface: "#ffffff",
  };
  const defaultSmtpConfig = {
    brevoApiKey: String(process.env.BREVO_API_KEY || "").trim(),
    siteUrl: String(process.env.SITE_URL || "https://viaplaycast.com").trim(),
    logoUrl: String(process.env.LOGO_URL || "").trim(),
    senderName: String(process.env.SMTP_SENDER_NAME || "ViaPlayCast").trim(),
    senderEmail: String(process.env.SMTP_SENDER_EMAIL || "support@streamhubmedia.com").trim(),
    expiryReminderDays: String(process.env.SUB_EXPIRY_REMINDER_DAYS || "5,2,1").trim(),
  };
  const envSportsKey = String(process.env.THESPORTSDB_KEY || "123").trim() || "123";
  const defaultSportsApiConfig = {
    tier: envSportsKey === "123" ? "free" : "paid",
    apiKey: envSportsKey,
    baseUrl: "https://www.thesportsdb.com/api/v1/json",
  };
  const defaultPricingHighlights = [
    "Monthly Premium Pass: 24/7 Free Customer Support",
    "Instant Account Activation",
    "Access to Over 50+ Sports Channels in One Place",
    "Pay-Per-View (PPV) Events",
    "No Geo-restriction",
    "Easy Access",
  ];
  const defaultPricingContent = {
    heading: "Select plan",
    description:
      "Watch RODEO, NFL, NCA, MLB, NHL, NBA, SOCCER, FIGHT, RUGBY, RACING, AWARD, COMIC & More!",
    highlights: defaultPricingHighlights,
    trustLine1: "Complete this purchase through our partner service - KLIKOMICS",
    trustLine2: "No Rebill: One-time payment, no auto-renewal.",
    trustLine3: "Instant Activation! Check Your Email Inbox For Stream Access Details.",
  };
  if (!existingSettings) {
    await settingsCol.insertOne({
      _id: "default",
      brand: "ViaPlayCast",
      tagline: "ViaPlayCast Live Sports",
      logoUrl: "",
      lightLogoUrl: "",
      faviconUrl: "",
      homeIcon: "🏠",
      homeImageUrl: "",
      homeBannerUrl: "",
      showBrandText: false,
      defaultTheme: "dark",
      matchDurationHours: 3,
      pricingPlans: [],
      pricingContent: defaultPricingContent,
      affiliateConfig: defaultAffiliateConfig,
      trialConfig: defaultTrialConfig,
      themeColors: defaultThemeColors,
      allowedOrigins: [],
      smtpConfig: defaultSmtpConfig,
      sportsApiConfig: defaultSportsApiConfig,
      updatedAt: new Date(),
    });
    setSportsApiConfig(defaultSportsApiConfig);
  } else {
    const patch = {};
    if (!existingSettings.affiliateConfig) {
      patch.affiliateConfig = defaultAffiliateConfig;
    } else {
      if (existingSettings.affiliateConfig.defaultOfferId === undefined) {
        patch["affiliateConfig.defaultOfferId"] = "21965449";
      }
      if (existingSettings.affiliateConfig.provider === undefined) {
        patch["affiliateConfig.provider"] = "o18a";
      }
      if (existingSettings.affiliateConfig.affshubBase === undefined) {
        patch["affiliateConfig.affshubBase"] = "https://go.affshub.com/go.php";
      }
      if (existingSettings.affiliateConfig.affshubOid === undefined) {
        patch["affiliateConfig.affshubOid"] = "200";
      }
    }
    if (!existingSettings.trialConfig) {
      patch.trialConfig = defaultTrialConfig;
    }
    if (!existingSettings.pricingContent) {
      patch.pricingContent = defaultPricingContent;
    } else if (!Array.isArray(existingSettings.pricingContent.highlights)) {
      patch["pricingContent.highlights"] = defaultPricingHighlights;
    }
    if (!existingSettings.themeColors) {
      patch.themeColors = defaultThemeColors;
    }
    if (!Array.isArray(existingSettings.allowedOrigins)) {
      patch.allowedOrigins = [];
    }
    if (!existingSettings.smtpConfig) {
      patch.smtpConfig = defaultSmtpConfig;
    }
    if (!existingSettings.sportsApiConfig) {
      patch.sportsApiConfig = defaultSportsApiConfig;
    }
    if (existingSettings.homeIcon === undefined) {
      patch.homeIcon = "🏠";
    }
    if (existingSettings.homeImageUrl === undefined) {
      patch.homeImageUrl = "";
    }
    if (existingSettings.homeBannerUrl === undefined) {
      patch.homeBannerUrl = "";
    }
    if (typeof existingSettings.matchDurationHours !== "number") {
      patch.matchDurationHours = 3;
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = new Date();
      await settingsCol.updateOne({ _id: "default" }, { $set: patch });
    }
    if (Array.isArray(existingSettings.allowedOrigins)) {
      setDynamicOrigins(existingSettings.allowedOrigins);
    }
    setSportsApiConfig(existingSettings.sportsApiConfig || defaultSportsApiConfig);
  }

  // Ensure pricingplans collection is populated from site_settings.pricingPlans if empty
  const pricingCol = database.collection("pricingplans");
  const existingPlansCount = await pricingCol.estimatedDocumentCount();
  const sourcePlans = existingSettings?.pricingPlans;
  if (existingPlansCount === 0 && Array.isArray(sourcePlans) && sourcePlans.length > 0) {
    const docs = sourcePlans.map((p, idx) => {
      const { monthlyNote, badgeColor, ...rest } = p || {};
      return {
        ...rest,
        order: typeof rest.order === "number" ? rest.order : idx,
        updatedAt: new Date(),
      };
    });
    await pricingCol.insertMany(docs);
  }

  // Cleanup legacy monthlyNote / badgeColor fields from existing pricing docs
  try {
    await pricingCol.updateMany({}, { $unset: { monthlyNote: "", badgeColor: "" } });
    await settingsCol.updateOne(
      { _id: "default", "pricingPlans.0": { $exists: true } },
      { $unset: { "pricingPlans.$[].monthlyNote": "", "pricingPlans.$[].badgeColor": "" } }
    );
  } catch {
    // Non-fatal
  }
}

async function connectMongo() {
  if (db) return db;
  client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  db = client.db(DB_NAME);

  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("users").createIndex({ hasPass: 1, planExpiresAt: 1 }),
    db.collection("pricingplans").createIndex({ id: 1 }),
    db.collection("pricingplans").createIndex({ order: 1 }),
    db.collection("selectedPlans").createIndex({ email: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ token: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ email: 1 }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("password_resets").createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection("password_resets").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("matches").createIndex({ slug: 1 }, { unique: true }),
    db.collection("matches").createIndex({ idEvent: 1 }),
    db.collection("matches").createIndex({ sport: 1, isPublished: 1, strTimestamp: 1 }),
    db.collection("matches").createIndex({ isPublished: 1, strTimestamp: 1 }),
    db.collection("leagues").createIndex({ sport: 1, topRank: 1 }),
    db.collection("sports").createIndex({ order: 1, name: 1 }),
    db.collection("cdn_assets").createIndex({ sourceUrl: 1 }, { unique: true }),
    db.collection("notifications").createIndex({ createdAt: -1 }),
    db.collection("notifications").createIndex({ read: 1 }),
    db.collection("channels").createIndex({ name: 1 }),
    db.collection("channels").createIndex({ slug: 1 }),
    db.collection("guest_trials").createIndex({ deviceId: 1 }),
    db.collection("guest_trials").createIndex({ ipHash: 1 }),
  ]);

  // One-time cleanup: merge any legacy custom_streams into matches and drop custom_streams
  try {
    const legacyStreams = await db.collection("custom_streams").find({}).toArray();
    for (const s of legacyStreams) {
      if (s.matchSlug && Array.isArray(s.sources) && s.sources.length > 0) {
        await db.collection("matches").updateOne(
          { slug: s.matchSlug, "sources.0": { $exists: false } },
          {
            $set: {
              sources: s.sources,
              embedUrl: s.embedUrl || s.sources[0]?.url || "",
              updatedAt: s.updatedAt || new Date(),
            },
          }
        );
      }
    }
    await db.collection("custom_streams").drop().catch(() => {});
  } catch {
    // Ignore if custom_streams does not exist
  }

  // One-time cleanup: keep only the newest session per email
  try {
    const dupes = await db
      .collection("sessions")
      .aggregate([
        { $sort: { createdAt: -1 } },
        { $group: { _id: "$email", ids: { $push: "$_id" }, count: { $sum: 1 } } },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();
    const toDelete = dupes.flatMap((d) => d.ids.slice(1));
    if (toDelete.length > 0) {
      await db.collection("sessions").deleteMany({ _id: { $in: toDelete } });
    }
  } catch {
    // Non-fatal
  }

  // Backfill missing slugs on existing channels
  try {
    const missingSlugChannels = await db
      .collection("channels")
      .find({ $or: [{ slug: { $exists: false } }, { slug: "" }, { slug: null }] })
      .toArray();
    if (missingSlugChannels.length > 0) {
      const existingDocs = await db
        .collection("channels")
        .find({ slug: { $exists: true, $ne: "" } }, { projection: { slug: 1 } })
        .toArray();
      const usedSlugs = new Set(existingDocs.map((d) => String(d.slug).toLowerCase()));
      for (const ch of missingSlugChannels) {
        const base =
          String(ch.name || "channel")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "") || "channel";
        let candidate = base;
        let n = 2;
        while (usedSlugs.has(candidate)) {
          candidate = `${base}-${n++}`;
        }
        usedSlugs.add(candidate);
        await db
          .collection("channels")
          .updateOne({ _id: ch._id }, { $set: { slug: candidate } });
      }
    }
  } catch {
    // Non-fatal
  }

  await seedInitialData(db);
  return db;
}

function getDb() {
  if (!db) throw new Error("MongoDB is not connected yet");
  return db;
}

module.exports = {
  connectMongo,
  getDb,
  hashPassword,
  verifyPassword,
};
