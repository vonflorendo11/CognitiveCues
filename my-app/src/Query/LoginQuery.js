// src/Query/LoginQuery.js

import { apiFetch } from "../config/api";
import UserSession from "./UserSession";

/**
 * Login user
 * POST /login/
 */
export default async function Login(username, password) {
  const resp = await apiFetch("/login/", {
    method: "POST",

    // ✅ DO NOT JSON.stringify here
    body: {
      username,
      password_hash: password,
    },
  });

  if (!resp.ok) {
    throw new Error(resp.body?.detail || "Login failed");
  }

  const user = resp.body;

  // 🔑 Persist correct backend response
  UserSession.setUser({
    id: user.id,
    username: user.username,
    role: user.role,          // MUST come from backend
    full_name: user.full_name,
  });

  return user;
}
