import React, { useEffect, useState } from "react";
import "./HintModal.css";

export default function HintModal({ open, onClose, quizId, feedback }) {
  const [hints, setHints] = useState([]);

  useEffect(() => {
    if (!open || !quizId) return;

    fetch("/data/quiz_hints.csv")
      .then((res) => res.text())
      .then((text) => {
        text = text.replace(/^\uFEFF/, "");
        const rows = text.trim().split("\n").slice(1);

        let matched = [];

        for (let line of rows) {
          if (!line.trim()) continue;

          line = line.replace(/\r/g, "");
          const firstComma = line.indexOf(",");
          if (firstComma === -1) continue;

          const csvId = line.substring(0, firstComma).trim();
          let jsonText = line.substring(firstComma + 1).trim();

          if (csvId == quizId) {
            try {
              jsonText = jsonText.replace(/^"|"$/g, "");
              jsonText = jsonText.replace(/'/g, '"').replace(/"""/g, '"');
              matched = JSON.parse(jsonText);
            } catch (err) {
              matched = ["Failed to parse hints."];
            }
          }
        }

        setHints(matched);
      })
      .catch(() => setHints(["Failed to load hints."]));
  }, [open, quizId]);

  if (!open) return null;

  return (
    <div className="modal-overlay" onMouseLeave={onClose}>
      <div className="modal-content hover-modal" onMouseLeave={onClose}>

        {/* FEEDBACK BOX FROM MODEL */}
        {feedback && (
          <div className="feedback-box">
            <p className="feedback-title">AI Feedback</p>
            <p className="feedback-text">{feedback.feedback}</p>
            <p className="severity-label">
              Severity: <strong>{feedback.severity_label}</strong>
            </p>
          </div>
        )}

        <h2 className="modal-title">💡Hints</h2>

        <ul className="modal-list">
          {hints.length > 0 ? (
            hints.map((h, i) => (
              <li key={i} className="hint-item">
                {h}
              </li>
            ))
          ) : (
            <li>No hints found for this quiz.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
