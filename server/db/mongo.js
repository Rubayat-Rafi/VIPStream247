const { MongoClient } = require("mongodb");
const crypto = require("crypto");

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
    affiliateBase: "",
    affiliateM: "",
    defaultAffiliateA: "",
    defaultOfferId: "21965449",
  };
  const defaultTrialConfig = {
    enabled: true,
    durationSeconds: 60,
  };
  if (!existingSettings) {
    await settingsCol.insertOne({
      _id: "default",
      brand: "VIPStream247",
      tagline: "VIPStream247 Live Sports",
      logoUrl: "",
      lightLogoUrl: "",
      showBrandText: false,
      defaultTheme: "dark",
      matchDurationHours: 3,
      pricingPlans: [],
      affiliateConfig: defaultAffiliateConfig,
      trialConfig: defaultTrialConfig,
      updatedAt: new Date(),
    });
  } else {
    const patch = {};
    if (!existingSettings.affiliateConfig) {
      patch.affiliateConfig = defaultAffiliateConfig;
    } else if (existingSettings.affiliateConfig.defaultOfferId === undefined) {
      patch["affiliateConfig.defaultOfferId"] = "21965449";
    }
    if (!existingSettings.trialConfig) {
      patch.trialConfig = defaultTrialConfig;
    }
    if (typeof existingSettings.matchDurationHours !== "number") {
      patch.matchDurationHours = 3;
    }
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = new Date();
      await settingsCol.updateOne({ _id: "default" }, { $set: patch });
    }
  }

  // Ensure pricingplans collection is populated from site_settings.pricingPlans if empty
  const pricingCol = database.collection("pricingplans");
  const existingPlansCount = await pricingCol.estimatedDocumentCount();
  const sourcePlans = existingSettings?.pricingPlans;
  if (existingPlansCount === 0 && Array.isArray(sourcePlans) && sourcePlans.length > 0) {
    const docs = sourcePlans.map((p, idx) => ({
      ...p,
      order: typeof p.order === "number" ? p.order : idx,
      updatedAt: new Date(),
    }));
    await pricingCol.insertMany(docs);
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
