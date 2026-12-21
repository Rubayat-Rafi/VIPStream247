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
}

async function connectMongo() {
  if (db) return db;
  client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  await client.connect();
  db = client.db(DB_NAME);

  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ token: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection("custom_streams").createIndex({ matchSlug: 1 }, { unique: true }),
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
