const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.PROD ? "https://vyron-gym-saas.onrender.com" : "")).replace(/\/+$/, "");
const CREDENTIALS_MODE = API_BASE_URL ? "include" : "same-origin";

function buildUrl(path) {
  return `${API_BASE_URL}/api${path}`;
}

function getCookie(name) {
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(name + "="));
  return match ? decodeURIComponent(match.split("=")[1]) : null;
}

async function ensureCsrfCookie() {
  if (!getCookie("csrftoken")) {
    await fetch(buildUrl("/auth/csrf/"), { credentials: CREDENTIALS_MODE });
  }
}

export async function api(path, { method = "GET", body } = {}) {
  const headers = {};
  if (method !== "GET" && method !== "HEAD") {
    await ensureCsrfCookie();
    const csrfToken = getCookie("csrftoken");
    if (csrfToken) {
      headers["X-CSRFToken"] = csrfToken;
    }
  }

  // File uploads: the browser must set the multipart header itself.
  const isUpload = body instanceof FormData;
  if (body !== undefined && !isUpload) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(buildUrl(path), {
    method,
    headers,
    credentials: CREDENTIALS_MODE,
    body:
      body === undefined ? undefined : isUpload ? body : JSON.stringify(body),
  });

  const data =
    response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error("Request failed");
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

// Turns any Django/DRF error shape (strings, lists, nested objects)
// into one readable sentence.
function flatten(value) {
  if (Array.isArray(value)) return value.map(flatten).join(" ");
  if (value && typeof value === "object") {
    return Object.entries(value)
      .map(([key, inner]) => `${key}: ${flatten(inner)}`)
      .join(" ");
  }
  return String(value);
}

export function errorText(error) {
  const data = error?.data;
  if (!data) return "Something went wrong. Please try again.";
  if (typeof data.detail === "string") return data.detail;
  return flatten(data);
}
