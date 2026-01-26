// src/pages/Login.js
import React, { useState } from "react";
import LoginApi from "../Query/LoginQuery.js";
import UserSession from "../Query/UserSession.js";
import "./Login.css";

export default function Login({ onLogin, onNavigate }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!username || !password) {
      setError("Please enter username and password");
      return;
    }

    setLoading(true);
    try {
      const userData = await LoginApi(username, password);

      const sessionUser = {
        id: userData.id ?? Date.now(),
        username: userData.username,
        role: userData.role ?? (userData.is_instructor ? "instructor" : "student"),
        full_name: userData.full_name ?? userData.fullName ?? null,
        is_instructor: !!(userData.is_instructor || userData.role === "instructor"),
      };

      UserSession.setUser(sessionUser);
      onLogin(sessionUser);

      if (sessionUser.is_instructor) {
        onNavigate("instructor-dashboard");
      } else {
        onNavigate("home");
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.detail ||
        err?.message ||
        "Invalid username or password";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="login-page">
      <div className="login-card">
        <h2>Sign In</h2>
        <p className="login-subtitle">
          Access your CognitiveCues account
        </p>

        <form onSubmit={submit} className="login-form">
          <div className="form-row">
            <label>Username</label>
            <input
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>

          <div className="form-row">
            <label>Password</label>
            <input
              autoComplete="current-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && <div className="form-error">{error}</div>}

          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={loading}>
              {loading ? "Signing in…" : "Sign In"}
            </button>

            <button
              type="button"
              className="btn link"
              onClick={() => onNavigate("register")}
            >
              Don’t have an account? Create one
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
