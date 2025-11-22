import React, { useEffect, useState } from "react";
import { Pie, Bar } from "react-chartjs-2";
import "chart.js/auto";

export default function BehaviorAnalytics() {
  const [records, setRecords] = useState([]);

  useEffect(() => {
    async function loadLogs() {
      try {
        const res = await fetch("http://localhost:8000/api/behavior-log/");
        const data = await res.json();

        if (data.status === "empty") {
          setRecords([]);
        } else {
          setRecords(data.records);
        }
      } catch (err) {
        console.error("Error loading logs:", err);
      }
    }
    loadLogs();
  }, []);

  if (records.length === 0) {
    return (
      <div style={{ padding: "20px" }}>
        <h2>No behavior logs yet.</h2>
      </div>
    );
  }

  // ----------------------------------------
  // PIE CHART DATA — SEVERITY DISTRIBUTION
  // ----------------------------------------
  const severityCounts = {
    None: 0,
    Mild: 0,
    Moderate: 0,
    Severe: 0,
  };

  records.forEach((r) => {
    const sev = r.severity_label || "None";
    if (severityCounts[sev] !== undefined) {
      severityCounts[sev] += 1;
    }
  });

  const pieChartData = {
    labels: ["None", "Mild", "Moderate", "Severe"],
    datasets: [
      {
        label: "Severity Distribution",
        data: [
          severityCounts.None,
          severityCounts.Mild,
          severityCounts.Moderate,
          severityCounts.Severe,
        ],
        backgroundColor: [
          "rgba(100, 181, 246, 0.7)", // none (blue)
          "rgba(129, 199, 132, 0.7)", // mild (green)
          "rgba(255, 241, 118, 0.7)", // moderate (yellow)
          "rgba(239, 83, 80, 0.7)",   // severe (red)
        ],
        borderWidth: 1,
      },
    ],
  };

  // ----------------------------------------
  // BAR GRAPH — TOTAL BEHAVIOR FREQUENCY
  // ----------------------------------------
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
        backgroundColor: "rgba(30, 136, 229, 0.7)",
        borderColor: "rgba(30, 136, 229, 1)",
        borderWidth: 1,
      },
    ],
  };

  return (
    <div style={{ padding: "30px" }}>
      <h1>Behavior Analytics Dashboard</h1>

      {/* PIE CHART */}
      <div style={{ width: "500px", margin: "0 auto" }}>
        <h2>Severity Distribution</h2>
        <Pie data={pieChartData} />
      </div>

      <hr style={{ margin: "40px 0" }} />

      {/* BAR CHART */}
      <div style={{ width: "800px", margin: "0 auto" }}>
        <h2>Total Behavior Frequency</h2>
        <Bar
          data={barChartData}
          options={{
            scales: {
              y: {
                beginAtZero: true,
              },
            },
          }}
        />
      </div>
    </div>
  );
}
