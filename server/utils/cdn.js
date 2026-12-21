const net = require("net");
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const DEFAULT_UPLOAD_URL = "https://cdn.postandhost.site/upload.php";

function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const norm = ip.toLowerCase();
    if (norm === "::1" || norm === "::") return true;
    if (norm.startsWith("fe80:") || norm.startsWith("fc") || norm.startsWith("fd")) return true;
    if (norm.startsWith("::ffff:")) {
      return isPrivateIp(norm.slice(7));
    }
  }
  return false;
}

function isSafeExternalUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
    const host = parsed.hostname.toLowerCase();
    if (!host || host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
      return false;
    }
    if (net.isIP(host) && isPrivateIp(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getCdnConfig() {
  const uploadUrl = String(process.env.CDN_UPLOAD_URL || DEFAULT_UPLOAD_URL).trim();
  const deleteUrl = String(
    process.env.CDN_DELETE_URL || uploadUrl.replace(/upload\.php$/i, "delete.php")
  ).trim();
  const apiKey = String(process.env.CDN_API_KEY || "").trim();
  return { uploadUrl, deleteUrl, apiKey };
}

function getHostname(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

function isCdnUrl(url) {
  if (!url || typeof url !== "string") return false;
  const { uploadUrl } = getCdnConfig();
  const cdnHost = getHostname(uploadUrl);
  const targetHost = getHostname(url);
  return Boolean(cdnHost && targetHost && cdnHost === targetHost);
}

function extensionFromMime(mimeType) {
  const map = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/webp": "webp",
    "image/gif": "gif",
    "image/svg+xml": "svg",
  };
  return map[String(mimeType || "").toLowerCase().split(";")[0].trim()] || "png";
}

function filenameFromUrl(url, mimeType) {
  try {
    const pathname = new URL(url).pathname;
    const base = pathname.split("/").pop() || "";
    const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 64);
    if (cleaned && /\.(png|jpe?g|webp|gif|svg)$/i.test(cleaned)) {
      return cleaned;
    }
  } catch {
    // ignore malformed URL
  }
  return `logo.${extensionFromMime(mimeType)}`;
}

async function uploadBufferToCdn(buffer, mimeType, fileName) {
  const { uploadUrl, apiKey } = getCdnConfig();
  if (!apiKey) {
    const err = new Error("CDN_API_KEY is not configured in server/.env");
    err.status = 500;
    throw err;
  }

  if (!buffer || buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
    const err = new Error("Image must be 5 MB or smaller");
    err.status = 400;
    throw err;
  }

  const safeMime = String(mimeType || "image/png").split(";")[0].trim().toLowerCase();
  const fallbackName = `logo.${extensionFromMime(safeMime)}`;
  const safeName =
    typeof fileName === "string" && fileName.trim()
      ? fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80)
      : fallbackName;

  const formData = new FormData();
  formData.append("image", new Blob([buffer], { type: safeMime }), safeName || fallbackName);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const upstream = await fetch(uploadUrl, {
      method: "POST",
      headers: { "X-API-KEY": apiKey },
      body: formData,
      signal: controller.signal,
    });

    const json = await upstream.json().catch(() => null);
    const url = json?.data?.url || json?.url || "";

    if (!upstream.ok || !/^https?:\/\//i.test(url)) {
      const msg = json?.error || json?.message || `CDN upload failed (HTTP ${upstream.status})`;
      const err = new Error(msg);
      err.status = 502;
      throw err;
    }

    return { url };
  } catch (err) {
    if (err?.status) throw err;
    const msg =
      err?.name === "AbortError"
        ? "CDN upload timed out"
        : err?.message || "Failed to connect to CDN";
    const wrapped = new Error(msg);
    wrapped.status = 502;
    throw wrapped;
  } finally {
    clearTimeout(timeout);
  }
}

async function mirrorImageUrlToCdn(sourceUrl, db) {
  const cleanUrl = String(sourceUrl || "").trim();
  if (!cleanUrl || !isSafeExternalUrl(cleanUrl)) {
    return { url: "", mirrored: false };
  }

  const { apiKey } = getCdnConfig();
  if (!apiKey || isCdnUrl(cleanUrl)) {
    return { url: cleanUrl, mirrored: isCdnUrl(cleanUrl) };
  }

  const assetsCol = db.collection("cdn_assets");
  const existing = await assetsCol.findOne({ sourceUrl: cleanUrl });
  if (existing?.cdnUrl) {
    return { url: existing.cdnUrl, mirrored: true };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(cleanUrl, { signal: controller.signal, redirect: "error" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const contentType = String(res.headers.get("content-type") || "").toLowerCase();
    if (!contentType.startsWith("image/")) {
      throw new Error(`Unsupported content-type: ${contentType || "unknown"}`);
    }

    const arrayBuf = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      throw new Error("Image size out of bounds");
    }

    const fileName = filenameFromUrl(cleanUrl, contentType);
    const { url: cdnUrl } = await uploadBufferToCdn(buffer, contentType, fileName);

    await assetsCol.updateOne(
      { sourceUrl: cleanUrl },
      { $set: { sourceUrl: cleanUrl, cdnUrl, createdAt: new Date() } },
      { upsert: true }
    );

    return { url: cdnUrl, mirrored: true };
  } catch (err) {
    console.warn(`CDN mirror skipped for ${cleanUrl}: ${err.message}`);
    return { url: cleanUrl, mirrored: false };
  } finally {
    clearTimeout(timeout);
  }
}

async function deleteImageFromCdn(cdnUrl) {
  const cleanUrl = String(cdnUrl || "").trim();
  if (!cleanUrl || !isCdnUrl(cleanUrl)) return { deleted: false };

  const { deleteUrl, apiKey } = getCdnConfig();
  if (!apiKey || !deleteUrl || deleteUrl === cleanUrl) {
    return { deleted: false };
  }

  let filename = "";
  try {
    filename = new URL(cleanUrl).pathname.split("/").pop() || "";
  } catch {
    filename = "";
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(deleteUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-KEY": apiKey,
      },
      body: JSON.stringify({ url: cleanUrl, filename }),
      signal: controller.signal,
    });
    return { deleted: res.ok };
  } catch (err) {
    console.warn(`CDN delete skipped for ${cleanUrl}: ${err.message}`);
    return { deleted: false };
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  MAX_UPLOAD_BYTES,
  isCdnUrl,
  uploadBufferToCdn,
  mirrorImageUrlToCdn,
  deleteImageFromCdn,
  extensionFromMime,
};
