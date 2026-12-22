const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const zlib = require("zlib");
const express = require("express");
const { connectMongo } = require("./db/mongo");
const { startSubscriptionCron } = require("./services/subscriptionCron");
const siteRoutes = require("./routes/siteRoutes");
const authRoutes = require("./routes/authRoutes");
const sportsRoutes = require("./routes/sportsRoutes");
const eventsRoutes = require("./routes/eventsRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const adminRoutes = require("./routes/adminRoutes");

const app = express();
const PORT = process.env.PORT || 8000;

app.disable("x-powered-by");
app.set("trust proxy", 1);

const allowedOrigins = Array.from(
  new Set(
    [
      // "http://localhost:5173",
      "https://v2.streamhub247.com",

      "http://viaplaycast.com",
      "https://viaplaycast.com",
      "http://www.viaplaycast.com",
      "https://www.viaplaycast.com",
      ...String(process.env.CLIENT_URL || "").split(","),
    ]
      .map((o) => o.trim().replace(/\/+$/, ""))
      .filter(Boolean)
  )
);

app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  const origin = req.headers.origin;
  if (allowedOrigins.includes("*")) {
    res.setHeader("Access-Control-Allow-Origin", "*");
  } else if (origin && allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,X-Device-Id");
  res.setHeader("Access-Control-Expose-Headers", "X-Cache, ETag");
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  return next();
});

const smallJsonParser = express.json({ limit: "1mb" });
const uploadJsonParser = express.json({ limit: "8mb" });
app.use((req, res, next) => {
  if (req.path === "/api/admin/upload-image") {
    return uploadJsonParser(req, res, next);
  }
  return smallJsonParser(req, res, next);
});

// Lightweight gzip compression for JSON responses >= 1 KB
app.use((req, res, next) => {
  const accept = String(req.headers["accept-encoding"] || "");
  if (!accept.includes("gzip")) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    const str = JSON.stringify(body);
    if (!str || str.length < 1024) {
      return origJson(body);
    }
    zlib.gzip(str, (err, compressed) => {
      if (res.headersSent) return;
      if (err) return origJson(body);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      return res.send(compressed);
    });
    return res;
  };
  return next();
});

// Root health check for Railway / load balancers
app.get("/", (_req, res) => {
  res.json({ ok: true, service: "vipstream247-server" });
});

// API Routers
app.use("/api", siteRoutes);
app.use("/api", authRoutes);
app.use("/api", sportsRoutes);
app.use("/api", eventsRoutes);
app.use("/api", paymentRoutes);
app.use("/api/admin", adminRoutes);

// Global Error Handler
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.status || 500;
  const message =
    status < 500 || err.expose || process.env.NODE_ENV === "development"
      ? err.message || "Request failed"
      : "Internal server error";
  res.status(status).json({ error: message });
});

connectMongo()
  .then(() => {
    startSubscriptionCron();
    app.listen(PORT, () => {
      console.log(`VIPStream247 server running on http://localhost:${PORT} (MongoDB connected)`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err.message);
    process.exit(1);
  });
