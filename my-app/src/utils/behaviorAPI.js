// src/api/behaviorAPI.js
import { apiFetch } from "../config/api";
import UserSession from "../Query/UserSession";

let inFlight = false; // 🧠 prevents overlapping calls

const VALID_SEVERITIES = ["none", "mild", "moderate", "severe"];

function normalizeResult(raw) {
  if (!raw || typeof raw !== "object") {
    return { severity: "none" };
  }

  const severity = VALID_SEVERITIES.includes(raw.severity)
    ? raw.severity
    : "none";

  return {
    severity,
    score:
      typeof raw.score === "number" && !Number.isNaN(raw.score)
        ? raw.score
        : null,
    details:
      raw.details && typeof raw.details === "object"
        ? raw.details
        : null,
  };
}

export async function detectBehavior(imageBase64, attemptId) {
  const user = UserSession.getUser();
  if (!user) throw new Error("Not authenticated");

  if (!imageBase64 || typeof imageBase64 !== "string") {
    throw new Error("Invalid image data");
  }

  if (!attemptId) {
    throw new Error("Missing attemptId");
  }

  // 🚫 Prevent overlapping ML calls
  if (inFlight) {
    return { severity: "none", skipped: true };
  }

  inFlight = true;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000); // ⏱️ 4s hard cap

    const resp = await apiFetch("/behavior/detect/", {
      method: "POST",
      username: user.username,
      signal: controller.signal,
      body: {
        image_base64: imageBase64,
        attempt_id: attemptId,
      },
    });

    clearTimeout(timeout);

    // ❌ Backend responded but not OK
    if (!resp || resp.ok === false) {
      console.warn("⚠️ Behavior API non-ok response:", resp?.body);
      return { severity: "none", backend_error: true };
    }

    return normalizeResult(resp.body);

  } catch (err) {
    if (err.name === "AbortError") {
      console.warn("⏱️ Behavior detection timeout");
      return { severity: "none", timeout: true };
    }

    console.error("❌ Behavior API failure:", err.message);
    return { severity: "none", error: true };
  } finally {
    inFlight = false;
  }
}
