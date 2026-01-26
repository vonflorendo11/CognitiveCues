import React, { useEffect, useState, useRef } from "react";
import UserSession from "../Query/UserSession";
import { apiFetch } from "../config/api";
import "./InstructorDashboard.css";

/* ================= CONSTANTS ================= */

const SEVERITY_COLORS = {
  none: "#9ca3af",
  mild: "#22c55e",
  moderate: "#facc15",
  severe: "#ef4444",
};

const SEVERITY_TO_VALUE = {
  none: 0,
  mild: 1,
  moderate: 2,
  severe: 3,
};

/* ================= HELPERS ================= */

function normalizeSeverity(sev) {
  return (sev || "none").toString().toLowerCase();
}

function SeverityBadge({ label }) {
  const sev = normalizeSeverity(label);
  return (
    <span
      className="severity-badge"
      style={{ background: SEVERITY_COLORS[sev] }}
    >
      {sev}
    </span>
  );
}

/* ================= MODAL ================= */

function ConfirmModal({ open, title, message, onCancel, onConfirm }) {
  if (!open) return null;

  return (
    <div className="modal-backdrop">
      <div className="modal">
        <h4>{title}</h4>
        <p>{message}</p>

        <div className="modal-actions">
          <button className="btn btn-outline" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={onConfirm}>
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= AGGREGATION ================= */

function computeOverallSeverityFromLogs(logs) {
  if (!logs || logs.length === 0) return "none";

  const sum = logs.reduce(
    (acc, l) => acc + (SEVERITY_TO_VALUE[normalizeSeverity(l.severity)] ?? 0),
    0
  );

  const avg = sum / logs.length;

  if (avg < 0.5) return "none";
  if (avg < 1.5) return "mild";
  if (avg < 2.5) return "moderate";
  return "severe";
}

/* ================= MAIN ================= */

export default function InstructorDashboard({ onNavigate }) {
  /* 🔑 USER MUST BE STATEFUL */
  const [user, setUser] = useState(null);

  const socketRef = useRef(null);

  const [students, setStudents] = useState([]);
  const [sessionLogs, setSessionLogs] = useState({});
  const [liveSeverity, setLiveSeverity] = useState({});
  const [overallSeverity, setOverallSeverity] = useState({});
  const [attempts, setAttempts] = useState({});
  const [attemptSeverities, setAttemptSeverities] = useState({});
  const [loading, setLoading] = useState(true);
  const [newStudent, setNewStudent] = useState("");
  const [wsStatus, setWsStatus] = useState("DISCONNECTED");
  const [confirm, setConfirm] = useState(null);

  /* ================= LOAD SESSION ================= */

  useEffect(() => {
    const u = UserSession.getUser();
    setUser(u);
  }, []);

  /* ================= AUTH GUARD ================= */

  useEffect(() => {
    if (user && user.role !== "instructor") {
      onNavigate("home");
    }
  }, [user, onNavigate]);

  /* ================= LOAD STUDENTS ================= */

  async function loadStudents() {
    setLoading(true);

    const resp = await apiFetch("/instructor/students/", {
      method: "GET",
      username: user.username,
    });

    if (!resp.ok) {
      console.error("Failed to load students", resp);
      setLoading(false);
      return;
    }

    setStudents(resp.body.students || []);
    setLoading(false);
  }


  /* ================= LOAD SCORES ================= */

  async function loadScores() {
    const resp = await apiFetch("/instructor/student-scores/", {
      method: "GET",
      username: user.username,
    });

    const scoreMap = {};
    resp.scores?.forEach((s) => {
      scoreMap[s.username] = s.score;
    });

    setStudents((prev) =>
      prev.map((s) => ({
        ...s,
        quiz_score: scoreMap[s.username] || "0/0",
      }))
    );
  }

  /* ================= ADD / REMOVE ================= */

  async function addStudent() {
    if (!newStudent.trim()) return;

    await apiFetch("/instructor/add-student/", {
      method: "POST",
      username: user.username,
      body: { student_username: newStudent.trim() },
    });

    setNewStudent("");
    loadStudents();
  }

  function askRemoveStudent(username) {
    setConfirm({
      title: "Remove student",
      message: `Remove "${username}"?`,
      onConfirm: async () => {
        await apiFetch("/instructor/remove-student/", {
          method: "POST",
          username: user.username,
          body: { student_username: username },
        });
        setConfirm(null);
        loadStudents();
      },
    });
  }

  /* ================= ATTEMPTS ================= */

  async function loadAttempts(studentUsername) {
    const resp = await apiFetch(
      `/instructor/student-attempts/?student_username=${studentUsername}`,
      { method: "GET", username: user.username }
    );

    if (!resp.ok) return;

    const list = resp.body.attempts || [];
    setAttempts((p) => ({ ...p, [studentUsername]: list }));

    for (const a of list) {
      const sevResp = await apiFetch(
        `/instructor/attempt-severity/?attempt_id=${a.id}`,
        { method: "GET", username: user.username }
      );

      if (!sevResp.ok) continue;

      setAttemptSeverities((p) => ({
        ...p,
        [a.id]: {
          ...sevResp.body,
          overall_severity: normalizeSeverity(
            sevResp.body.overall_severity
          ),
        },
      }));
    }
  }


  /* ================= WEBSOCKET + DATA ================= */

  useEffect(() => {
    if (!user?.username) return;

    loadStudents().then(loadScores);

    const socket = new WebSocket(
      `ws://localhost:8000/ws/instructor/${user.username}/`
    );

    socket.onopen = () => setWsStatus("CONNECTED");
    socket.onclose = () => setWsStatus("DISCONNECTED");

    socket.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (!msg.payload) return;

      const { student_username, severity, timestamp } = msg.payload;
      const norm = normalizeSeverity(severity);

      setLiveSeverity((p) => ({ ...p, [student_username]: norm }));
      setSessionLogs((p) => ({
        ...p,
        [student_username]: [
          ...(p[student_username] || []),
          { severity: norm, timestamp },
        ],
      }));
    };

    socketRef.current = socket;
    return () => socket.close();
  }, [user]);

  /* ================= OVERALL ================= */

  useEffect(() => {
    Object.entries(sessionLogs).forEach(([u, logs]) => {
      setOverallSeverity((p) => ({
        ...p,
        [u]: computeOverallSeverityFromLogs(logs),
      }));
    });
  }, [sessionLogs]);

  if (loading) {
    return <div className="page">Loading instructor dashboard…</div>;
  }

  /* ================= RENDER ================= */

  return (
    <section className="page instructor-dashboard">
      <div className="dashboard-header">
        <h2>Instructor Dashboard</h2>
        <span
          className="ws-status"
          style={{ color: wsStatus === "CONNECTED" ? "green" : "red" }}
        >
          ● {wsStatus}
        </span>
      </div>

      <div className="add-student">
        <input
          value={newStudent}
          onChange={(e) => setNewStudent(e.target.value)}
          placeholder="Student username"
        />
        <button className="btn btn-primary" onClick={addStudent}>
          Add Student
        </button>
      </div>

      <div className="student-grid">
        {students.map((s) => (
          <div key={s.username} className="student-card">
            <strong>{s.full_name || s.username}</strong>

            <div className="card-row">
              <span>Quiz Score</span>
              <span>{s.quiz_score}</span>
            </div>

            <div className="card-actions">
              <button
                className="btn btn-outline"
                onClick={() => loadAttempts(s.username)}
              >
                View Session
              </button>

              <button
                className="btn btn-danger"
                onClick={() => askRemoveStudent(s.username)}
              >
                Remove
              </button>
            </div>

            {attempts[s.username] && (
              <table className="attempt-table">
                <thead>
                  <tr>
                    <th>Quiz</th>
                    <th>Avg</th>
                    <th>Severity</th>
                  </tr>
                </thead>
                <tbody>
                  {attempts[s.username].map((a) => {
                    const sev = attemptSeverities[a.id];
                    return (
                      <tr key={a.id}>
                        <td>{a.quiz}</td>
                        <td>{sev ? sev.average_score.toFixed(2) : "—"}</td>
                        <td>
                          <SeverityBadge label={sev?.overall_severity} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>

      <ConfirmModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        onCancel={() => setConfirm(null)}
        onConfirm={confirm?.onConfirm}
      />
    </section>
  );
}
