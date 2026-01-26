// src/pages/Register.js
import React, { useState } from "react";
import { apiFetch } from "../config/api";
import UserSession from "../Query/UserSession";
import "./Register.css";

export default function Register({ onRegister, onNavigate }) {
  const [username, setUsername] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [role, setRole] = useState("student");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fullName = `${firstName || ""}${firstName && lastName ? " " : ""}${lastName || ""}`;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);

    if (!username.trim()) return setError("Please provide a username.");
    if (!password) return setError("Please provide a password.");
    if (password !== confirm) return setError("Passwords do not match.");
    if (!firstName.trim() && !lastName.trim())
      return setError("Please provide at least a first or last name.");

    setLoading(true);

    try {
      const resp = await apiFetch("/register/", {
        method: "POST",
        body: {
          username: username.trim(),
          password,
          full_name: fullName,
          role,
        },
      });

      if (!resp.ok) {
        throw new Error(resp.body?.detail || "Registration failed");
      }

      const created = resp.body || {};

      const sessionUser = {
        username: created.username ?? username.trim(),
        role: created.role ?? role,
        full_name: created.full_name ?? fullName,
      };

      UserSession.setUser(sessionUser);
      onRegister?.(sessionUser);

      onNavigate?.(sessionUser.role === "instructor" ? "instructor-dashboard" : "home");
    } catch (err) {
      console.error("Register error:", err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="register-page">
      <div className="register-card">
        <h2>Create Account</h2>
        <p className="register-subtitle">
          Join CognitiveCues to start your learning journey.
        </p>

        <form onSubmit={handleSubmit} className="register-form">
          <div className="form-row">
            <label>Username</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>

          <div className="form-row split">
            <div>
              <label>First Name</label>
              <input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
            </div>
            <div>
              <label>Last Name</label>
              <input value={lastName} onChange={(e) => setLastName(e.target.value)} />
            </div>
          </div>

          <div className="form-row">
            <label>Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="student">Student</option>
              <option value="instructor">Instructor</option>
            </select>
          </div>

          <div className="form-row">
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          <div className="form-row">
            <label>Confirm Password</label>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>

          {error && <div className="form-error">{error}</div>}

          <div className="form-actions">
            <button className="btn primary" type="submit" disabled={loading}>
              {loading ? "Creating account…" : "Create Account"}
            </button>

            <button
              type="button"
              className="btn link"
              onClick={() => onNavigate?.("login")}
            >
              Already have an account? Sign in
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
