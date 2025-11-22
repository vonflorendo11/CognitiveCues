// src/pages/QuizBuilder.js
import React, { useState, useEffect, useRef } from "react";
import TableofContents from "../components/TableofContents";
import CodeEditor from "../components/CodeEditor";
import HintModal from "../components/HintModal";
import MotivationModal from "../components/MotivationModal";

import {
  loadAllQuizzes,
  getAllQuizzes,
  setEditedCode,
} from "./Quizzes/QuizManager.js";

import { detectBehavior } from "../utils/behaviorAPI";
import Webcam from "react-webcam";

import "./QuizBuilder.css";
import "../App.css";

export default function QuizBuilder({ onNavigate, user }) {
  // -------------------------------
  // Webcam + Behavior detection
  // -------------------------------
  const webcamRef = useRef(null);

  // realtime detection values
  const [feedback, setFeedback] = useState(null);
  const [isRunning, setIsRunning] = useState(true);

  // modal states
  const [openHintModal, setOpenHintModal] = useState(false);
  const [openMotivationModal, setOpenMotivationModal] = useState(false);
  const [latestSeverity, setLatestSeverity] = useState("None");

  // minute-bucket: store severities seen within the current minute
  const [minuteData, setMinuteData] = useState([]);
  // ref to avoid stale closures for the 1-minute timer
  const minuteDataRef = useRef([]);
  // helper to push into minuteData state + ref
  const pushMinuteSeverity = (sev) => {
    setMinuteData((prev) => {
      const next = [...prev, sev];
      minuteDataRef.current = next;
      return next;
    });
  };

  // -------------------------------
  // BEHAVIOR DETECTION LOOP (every ~1.5s)
  // -------------------------------
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!isRunning) {
        // detection paused
        return;
      }
      if (!webcamRef.current) {
        console.log("❌ webcamRef.current is null");
        return;
      }

      const screenshot = webcamRef.current.getScreenshot();
      if (!screenshot) {
        // sometimes webcam needs a moment to warm up
        return;
      }

      const base64Data = screenshot.replace("data:image/jpeg;base64,", "");

      try {
        const result = await detectBehavior(base64Data);
        // result expected shape: { severity_label: "None"|"Mild"|... , feedback: "...", ... }
        if (result) {
          console.log("🤖 Detection result:", result);
          setFeedback(result);
          setLatestSeverity(result.severity_label || "None");
          // record severity into current minute bucket (and ref)
          pushMinuteSeverity(result.severity_label || "None");
        }
      } catch (err) {
        console.log("🔥 detectBehavior error:", err);
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [isRunning]);

  // -------------------------------
  // EVALUATE BUCKET (priority-based) — called every minute by a fixed timer
  // -------------------------------
  const evaluateMinuteBucket = () => {
    const data = minuteDataRef.current || [];
    if (!data || data.length === 0) {
      console.log("⏳ evaluateMinuteBucket: no detections this minute");
      // make sure modals are closed when no events
      // (you may want to keep previous modal open instead; current behavior closes both)
      setOpenHintModal(false);
      setOpenMotivationModal(false);
      return;
    }

    console.log("⏳ Evaluating minute bucket:", data);

    const counts = { None: 0, Mild: 0, Moderate: 0, Severe: 0 };
    data.forEach((s) => {
      if (counts.hasOwnProperty(s)) counts[s] += 1;
    });

    console.log("📊 counts:", counts);

    // Priority-based dominance: Severe > Moderate > Mild > None
    let finalSeverity = "None";
    if (counts.Severe > 0) finalSeverity = "Severe";
    else if (counts.Moderate > 0) finalSeverity = "Moderate";
    else if (counts.Mild > 0) finalSeverity = "Mild";
    else finalSeverity = "None";

    console.log("🔔 Dominant severity for minute:", finalSeverity);

    // Show exactly one modal per minute according to dominant severity
    if (finalSeverity === "Severe") {
      setOpenMotivationModal(false);
      setOpenHintModal(true);
    } else if (finalSeverity === "Moderate" || finalSeverity === "Mild") {
      setOpenHintModal(false);
      setOpenMotivationModal(true);
    } else {
      // None -> close both
      setOpenHintModal(false);
      setOpenMotivationModal(false);
    }

    // Reset minute bucket
    minuteDataRef.current = [];
    setMinuteData([]);
  };

  // Start a fixed 1-minute timer that never resets (important: empty deps)
  useEffect(() => {
    console.log("⏰ Starting 1-minute evaluation timer");
    const timer = setInterval(() => {
      console.log("⏰ 1-minute timer triggered");
      evaluateMinuteBucket();
    }, 60000); // 60000 ms = 1 minute

    return () => {
      clearInterval(timer);
      console.log("⏰ Cleared 1-minute evaluation timer");
    };
  }, []); // empty deps -> won't reset

  // -------------------------------
  // QUIZ logic (unchanged)
  // -------------------------------
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizzes, setQuizzes] = useState([]);

  const shuffleArray = (array) => {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  useEffect(() => {
    async function init() {
      await loadAllQuizzes();
      setQuizzes(shuffleArray(getAllQuizzes()));
    }
    init();
  }, []);

  useEffect(() => {
    if (quizzes.length > 0) {
      const current = quizzes[currentQuizIndex];
      console.log(`📘 Viewing quiz: ${current.title || current.id}`);
    }
  }, [currentQuizIndex, quizzes]);

  const quiz = quizzes[currentQuizIndex];
  if (!quiz) return <p>Loading quizzes...</p>;

  const displayedCode = quiz.editedCode || quiz.initialCode;

  const handleRunCode = async ({ code, input }) => {
    try {
      const response = await fetch("/api/compile/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, input }),
      });
      if (!response.ok) throw new Error("Failed to run code");
      return await response.json();
    } catch (error) {
      console.error("Run error:", error);
      return { output: `Error: ${error.message}` };
    }
  };

  const handleSelectQuiz = (index) => {
    setCurrentQuizIndex(index);
    document.querySelector(".quiz-builder")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  const handleCodeChange = (newCode) => {
    const quizId = quiz.id;
    setEditedCode(quizId, newCode);
    setQuizzes(getAllQuizzes());
  };

  const tocItems = quizzes.map((q) => ({
    label: q.title || q.id,
    id: q.id,
  }));

  // Map CSV hint ID (keeps your existing mapping logic)
  const csvQuizId =
    (quiz.difficulty.charCodeAt(0) - "A".charCodeAt(0)) * 3 + quiz.number;

  console.log("Mapped quiz.id:", quiz.id, "→ csvQuizId:", csvQuizId);

  return (
    <>
      {/* Hidden Webcam (unchanged) */}
      <Webcam
        audio={false}
        ref={webcamRef}
        screenshotFormat="image/jpeg"
        videoConstraints={{ width: 640, height: 480 }}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: "320px",
          height: "240px",
          opacity: 0.0001,
          pointerEvents: "none",
          zIndex: -1,
        }}
      />

      {/* Table of Contents */}
      <TableofContents
        disableTransform
        isOpen={true}
        onToggle={() => setIsTocOpen((prev) => !prev)}
        items={tocItems.map((item) => item.label)}
        onSelect={(label) => {
          const index = tocItems.findIndex((i) => i.label === label);
          if (index !== -1) handleSelectQuiz(index);
        }}
      />

      <div className="quiz-builder">
        <main className="main-content">
          <div className="content-area">
            {/* Quiz Problem */}
            <section className="problem-section">
              <header className="top-bar">
                <h2 className="Quiz-title">{quiz.title}</h2>
              </header>
              <h3>Problem Statement</h3>
              <p className="problem-text">{quiz.problemStatement}</p>
            </section>

            {/* Code Editor */}
            <section className="code-editor-wrapper">
              <div className="code-container">
                <CodeEditor
                  initialCode={displayedCode}
                  onChange={handleCodeChange}
                  onSubmit={handleRunCode}
                />
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* TEST BUTTON */}
      <button
        onClick={() => {
          pushMinuteSeverity("Severe");
          evaluateMinuteBucket();
        }}
        style={{
          position: "fixed",
          bottom: 20,
          right: 20,
          zIndex: 9999,
          padding: "10px 20px",
          background: "#1e273f",
          color: "white",
          borderRadius: "8px",
          border: "none",
        }}
      >
        TEST HINTS
      </button>


      {/* Hint Modal */}
      <HintModal
        open={openHintModal}
        onClose={() => setOpenHintModal(false)}
        quizId={csvQuizId}
      />

      {/* Motivation Modal */}
      <MotivationModal
        open={openMotivationModal}
        onClose={() => setOpenMotivationModal(false)}
        severity={latestSeverity}
      />
    </>
  );
}
