const crypto = require("crypto");

const DEFAULT_EXPIRES_IN = 7 * 24 * 60 * 60; // 7 days
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString("hex");
let warnedMissingSecret = false;

function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || process.env.SESSION_SECRET || "").trim();
  if (configured && configured !== "your_session_secret_here" && configured.length >= 16) {
    return configured;
  }
  if (!warnedMissingSecret) {
    warnedMissingSecret = true;
    console.warn(
      "[SECURITY] JWT_SECRET / SESSION_SECRET is missing or too short in server/.env. Using an ephemeral secret for this process."
    );
  }
  return EPHEMERAL_SECRET;
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(str) {
  return Buffer.from(str, "base64url").toString("utf8");
}

function signData(unsignedToken, secret) {
  return crypto.createHmac("sha256", secret).update(unsignedToken).digest("base64url");
}

function signJwt(payload, expiresInSeconds = DEFAULT_EXPIRES_IN) {
  const nowSec = Math.floor(Date.now() / 1000);
  const exp = nowSec + expiresInSeconds;
  const jti = crypto.randomBytes(16).toString("hex");

  const header = { alg: "HS256", typ: "JWT" };
  const body = {
    ...payload,
    iat: nowSec,
    exp,
    jti,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(body));
  const unsigned = `${encodedHeader}.${encodedPayload}`;
  const signature = signData(unsigned, getJwtSecret());

  return {
    token: `${unsigned}.${signature}`,
    jti,
    expiresAt: new Date(exp * 1000),
  };
}

function verifyJwt(token) {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, encodedSig] = parts;
  if (!encodedHeader || !encodedPayload || !encodedSig) return null;

  try {
    const header = JSON.parse(base64UrlDecode(encodedHeader));
    if (header?.alg !== "HS256") return null;

    const unsigned = `${encodedHeader}.${encodedPayload}`;
    const expectedSig = signData(unsigned, getJwtSecret());

    const sigBuf = Buffer.from(encodedSig, "base64url");
    const expectedBuf = Buffer.from(expectedSig, "base64url");
    if (sigBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (!payload || typeof payload.exp !== "number") return null;
    if (Math.floor(Date.now() / 1000) >= payload.exp) return null;

    return payload;
  } catch {
    return null;
  }
}

module.exports = { signJwt, verifyJwt };
