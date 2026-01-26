// src/config/api.js

// ======================================================
// API Configuration
// ======================================================
// Uses environment variable in production,
// falls back to localhost in development
export const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://localhost:8000";

/**
 * Centralized fetch wrapper
 *
 * Features:
 * - Automatically prefixes API base URL
 * - Safely injects X-User header
 * - Handles JSON bodies correctly
 * - Works for GET / POST / PUT / DELETE
 * - Prevents header overwriting bugs
 * - Matches backend get_request_user()
 */
export async function apiFetch(path, options = {}) {
  const {
    username,
    body,
    headers: customHeaders,
    ...rest
  } = options;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,

    headers: {
      "Content-Type": "application/json",
      ...(username ? { "X-User": username } : {}),
      ...(customHeaders || {}),
    },

    credentials: "include",

    // Only attach body if provided (important for GET requests)
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await response.json();
  } catch (e) {
    // Non-JSON response (allowed)
  }

  return {
    ok: response.ok,
    status: response.status,
    body: data,
  };
}

// Optional default export (keeps compatibility)
export default apiFetch;
