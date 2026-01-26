// src/Query/PostUser.js
import API_BASE_URL, { apiFetch } from "../config/api";

/**
 * Normalizes a server response into a minimal session user object.
 * @param {object} obj
 * @returns {{id: any, username: string, role: string, full_name: string}}
 */
function normalizeUser(obj = {}, fallbackUsername = "") {
  return {
    id: obj.id ?? obj.pk ?? null,
    username: obj.username ?? fallbackUsername,
    role: obj.role ?? (obj.is_instructor ? "instructor" : obj.role) ?? "student",
    full_name: obj.full_name ?? `${obj.first_name ?? ""}${obj.first_name && obj.last_name ? " " : ""}${obj.last_name ?? ""}`.trim() || null,
  };
}

/**
 * registerStudent
 * Registers a student via the existing '/register/' endpoint.
 * NOTE: backend RegisterView expects `password_hash` (per existing code snippets).
 *
 * @param {string} username
 * @param {string} firstname
 * @param {string} lastname
 * @param {string} password
 * @returns {Promise<object>} normalized user object
 */
export async function registerStudent(username, firstname = "", lastname = "", password) {
  if (!username) throw new Error("username is required");
  if (!password) throw new Error("password is required");

  const payload = {
    username,
    password_hash: password,
    full_name: `${firstname || ""}${firstname && lastname ? " " : ""}${lastname || ""}`.trim(),
    role: "student",
  };

  const resp = await apiFetch("/register/", { method: "POST", body: payload });

  if (!resp.ok) {
    const errMsg = resp.data?.detail || resp.data?.message || (typeof resp.data === "string" ? resp.data : `Failed to register student (status ${resp.status})`);
    throw new Error(errMsg);
  }

  const created = resp.data || {};
  return normalizeUser(created, username);
}

/**
 * registerInstructor
 * Registers an instructor via '/instructor/register/' endpoint we added.
 * Backend expects { username, password, full_name } in the example.
 *
 * @param {string} username
 * @param {string} firstname
 * @param {string} lastname
 * @param {string} password
 * @returns {Promise<object>} normalized user object
 */
export async function registerInstructor(username, firstname = "", lastname = "", password) {
  if (!username) throw new Error("username is required");
  if (!password) throw new Error("password is required");

  const payload = {
    username,
    password, // instructor endpoint expects "password"
    full_name: `${firstname || ""}${firstname && lastname ? " " : ""}${lastname || ""}`.trim(),
  };

  const resp = await apiFetch("/instructor/register/", { method: "POST", body: payload });

  if (!resp.ok) {
    const errMsg = resp.data?.detail || resp.data?.message || (typeof resp.data === "string" ? resp.data : `Failed to register instructor (status ${resp.status})`);
    throw new Error(errMsg);
  }

  const created = resp.data || {};
  return normalizeUser(created, username);
}

/**
 * Default export for backwards compatibility.
 * The legacy code called PostUser(username, firstname, lastname, password)
 * — we keep that signature and default to creating a student account.
 */
export default async function PostUser(username, firstname, lastname, password, opts = {}) {
  const role = (opts.role || "student").toLowerCase();

  if (role === "instructor") {
    return registerInstructor(username, firstname, lastname, password);
  }

  // default: student
  return registerStudent(username, firstname, lastname, password);
}
