import React, { useEffect, useState } from "react";
import { Pie, Bar } from "react-chartjs-2";
import "chart.js/auto";
import "./BehaviorAnalytics.css";

export default function BehaviorAnalytics() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);

  /* ================= LOAD LOGS ================= */
  const loadLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch("http://localhost:8000/api/behavior-log/");
      const data = await res.json();

      if (data.status === "empty") {
        setRecords([]);
      } else {
        setRecords(data.records || []);
      }

      console.log("📊 Raw behavior records:", data.records);
    } catch (err) {
      console.error("❌ Error loading logs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  /* ================= CSV DOWNLOAD ================= */
  const downloadCSV = () => {
    if (records.length === 0) {
      alert("No data to export.");
      return;
    }

    const headers = [
      "timestamp",
      "severity_label",
      "rapid_blinking",
      "blank_expression",
      "lip_biting",
      "crossed_arms",
      "touching_face",
      "frowning",
    ];

    const csvRows = [
      headers.join(","),
      ...records.map((r) =>
        headers.map((h) => JSON.stringify(r[h] ?? "")).join(",")
      ),
    ];

    const blob = new Blob([csvRows.join("\n")], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "behavior_analytics.csv";
    a.click();

    window.URL.revokeObjectURL(url);
  };

  /* ================= RESET DATA ================= */
  const resetData = async () => {
    const confirmReset = window.confirm(
      "Are you sure you want to delete ALL behavior analytics data?\nThis action cannot be undone."
    );

    if (!confirmReset) return;

    setLoading(true);

    try {
      const res = await fetch(
        "http://localhost:8000/api/behavior-log/reset/",
        { method: "POST" }
      );

      if (res.ok) {
        setRecords([]);
        alert("Behavior analytics data reset successfully.");
      } else {
        alert("Failed to reset data.");
      }
    } catch (err) {
      console.error("❌ Reset failed:", err);
      alert("Server error while resetting data.");
    } finally {
      setLoading(false);
    }
  };

  /* ================= EMPTY STATE ================= */
  if (!loading && records.length === 0) {
    return (
      <div className="analytics-container">
        <h1>Behavior Analytics Dashboard</h1>
        <p className="muted">No behavior logs yet.</p>

        <button className="btn secondary" disabled>
          Download CSV
        </button>
      </div>
    );
  }

  /* ================= PIE CHART ================= */
  const severityCounts = {
    None: 0,
    Mild: 0,
    Moderate: 0,
    Severe: 0,
  };

  records.forEach((r) => {
    const sev = (r.severity_label || "none").toLowerCase();

    if (sev === "none") severityCounts.None++;
    else if (sev === "mild") severityCounts.Mild++;
    else if (sev === "moderate") severityCounts.Moderate++;
    else if (sev === "severe") severityCounts.Severe++;
  });

  const pieChartData = {
    labels: Object.keys(severityCounts),
    datasets: [
      {
        label: "Severity Distribution",
        data: Object.values(severityCounts),
        backgroundColor: [
          "rgba(148, 163, 184, 0.7)", // none
          "rgba(34, 197, 94, 0.7)",   // mild
          "rgba(250, 204, 21, 0.7)",  // moderate
          "rgba(239, 68, 68, 0.7)",   // severe
        ],
      },
    ],
  };

  /* ================= BAR CHART ================= */
  const behaviorTotals = {
    rapid_blinking: 0,
    blank_expression: 0,
    lip_biting: 0,
    crossed_arms: 0,
    touching_face: 0,
    frowning: 0,
  };

  records.forEach((r) => {
    for (let key in behaviorTotals) {
      behaviorTotals[key] += Number(r[key] || 0);
    }
  });

  const barChartData = {
    labels: Object.keys(behaviorTotals),
    datasets: [
      {
        label: "Total Behavior Count",
        data: Object.values(behaviorTotals),
        backgroundColor: "rgba(59, 130, 246, 0.7)",
      },
    ],
  };

  /* ================= RENDER ================= */
  return (
    <div className="analytics-container">
      <div className="analytics-header">
        <h1>Behavior Analytics Dashboard</h1>

        <div className="actions">
          <button className="btn secondary" onClick={downloadCSV}>
            Download CSV
          </button>
          <button
            className="btn danger"
            onClick={resetData}
            disabled={loading}
          >
            {loading ? "Resetting..." : "Reset Data"}
          </button>
        </div>
      </div>

      {loading && <p className="muted">Loading analytics…</p>}

      <div className="analytics-grid">
        <div className="card">
          <h2>Severity Distribution</h2>
          <Pie data={pieChartData} />
        </div>

        <div className="card wide">
          <h2>Total Behavior Frequency</h2>
          <Bar
            data={barChartData}
            options={{
              scales: {
                y: { beginAtZero: true },
              },
            }}
          />
        </div>
      </div>
    </div>
  );
}
