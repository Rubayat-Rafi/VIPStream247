const STORAGE_KEY = "vipstream_device_id";
const COOKIE_NAME = "vipstream_did";

function readCookie(name) {
  try {
    const match = document.cookie
      .split("; ")
      .find((row) => row.startsWith(`${name}=`));
    return match ? decodeURIComponent(match.split("=")[1] || "") : "";
  } catch {
    return "";
  }
}

function writeCookie(name, value) {
  try {
    document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`;
  } catch {
    // ignore cookie errors
  }
}

export function getDeviceId() {
  let id = "";
  try {
    id = localStorage.getItem(STORAGE_KEY) || "";
  } catch {
    // ignore storage errors
  }

  if (!id) {
    id = readCookie(COOKIE_NAME);
  }

  if (!id) {
    id = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
  }

  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
  writeCookie(COOKIE_NAME, id);

  return id;
}
