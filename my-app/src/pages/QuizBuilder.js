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

import { apiFetch } from "../config/api";
import UserSession from "../Query/UserSession";

export default function QuizBuilder() {
  const webcamRef = useRef(null);
  const minuteDataRef = useRef([]);

  /* ================= UI / BEHAVIOR STATE ================= */
  const [isRunning, setIsRunning] = useState(true);
  const [detectionReady, setDetectionReady] = useState(false);
  const [latestSeverity, setLatestSeverity] = useState("none");

  const [openHintModal, setOpenHintModal] = useState(false);
  const [openMotivationModal, setOpenMotivationModal] = useState(false);

  const [minuteData, setMinuteData] = useState([]);

  const pushMinuteSeverity = (sev) => {
    setMinuteData((prev) => {
      const next = [...prev, sev];
      minuteDataRef.current = next;
      return next;
    });
  };

  /* ================= QUIZ STATE ================= */
  const [currentQuizIndex, setCurrentQuizIndex] = useState(0);
  const [quizzes, setQuizzes] = useState([]);
  const [attemptId, setAttemptId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [score, setScore] = useState(null);

  /* ================= LOAD QUIZZES ================= */
  useEffect(() => {
    async function init() {
      await loadAllQuizzes();
      setQuizzes(getAllQuizzes());
    }
    init();
  }, []);

  const quiz = quizzes[currentQuizIndex];

  /* ================= RESET ON QUIZ CHANGE ================= */
  useEffect(() => {
    // 🔁 new quiz = new behavior session
    setIsRunning(true);
    setDetectionReady(false);
    setLatestSeverity("none");
    setMinuteData([]);
    minuteDataRef.current = [];
    setAttemptId(null);
  }, [currentQuizIndex]);

  /* ================= DERIVED VALUES ================= */
  const displayedCode = quiz?.editedCode || quiz?.initialCode || "";

  const csvQuizId = quiz
    ? (quiz.difficulty.charCodeAt(0) - 65) * 3 + quiz.number
    : null;

  /* ================= START QUIZ SESSION ================= */
  useEffect(() => {
    const user = UserSession.getUser();
    if (!user || !quiz) return;

    // 🔒 hard reset before new attempt
    setIsRunning(true);
    setDetectionReady(false);
    setAttemptId(null);

    async function startAttempt() {
      if (!quiz?.quizId || Number.isNaN(quiz.quizId)) {
        console.error("❌ Invalid DB quizId:", quiz);
        return;
      }

      try {
        const resp = await apiFetch("/start-quiz-attempt/", {
          method: "POST",
          username: user.username,
          body: {
            quiz_id: quiz.quizId,
          },
        });

        if (!resp.ok) {
          throw new Error(resp.body?.error || "Failed to start attempt");
        }

        sessionStorage.setItem("attempt_id", resp.body.attempt_id);
        setAttemptId(resp.body.attempt_id);

        // ⏳ allow backend + models to stabilize
        setTimeout(() => setDetectionReady(true), 1000);

        console.log("🟢 Attempt started:", resp.body.attempt_id);
      } catch (err) {
        console.error("🔥 Start attempt error:", err.message);
      }
    }

    startAttempt();
  }, [quiz]);

  /* ================= BEHAVIOR DETECTION LOOP ================= */
  useEffect(() => {
    if (!attemptId || !detectionReady) return;

    let cancelled = false;

    const loop = async () => {
      if (cancelled || !isRunning) return;

      if (webcamRef.current) {
        const screenshot = webcamRef.current.getScreenshot();

        if (screenshot?.startsWith("data:image")) {
          const base64Image = screenshot.split(",")[1];

          try {
            const result = await detectBehavior(base64Image, attemptId);

            // 🔍 DEBUG: raw backend response
            console.log("🧠 Behavior result:", {
              ok: true,
              status: 200,
              body: result,
            });

            const sev = result?.severity || "none";

            // 🔍 DEBUG: extracted severity
            console.log("➡️ Parsed severity:", sev);

            setLatestSeverity(sev);
            pushMinuteSeverity(sev);
          } catch (err) {
            console.error("❌ Behavior detection error:", err.message);
          }

        }
      }

      setTimeout(loop, 1500);
    };

    loop();

    return () => {
      cancelled = true;
    };
  }, [attemptId, detectionReady, isRunning]);

  /* ================= SUBMIT QUIZ ================= */
  const handleSubmitQuiz = async () => {
    const user = UserSession.getUser();
    if (!user || !quiz || !attemptId) {
      alert("Quiz session not ready yet.");
      return;
    }

    // 🛑 stop detection immediately
    setIsRunning(false);
    setDetectionReady(false);
    setSubmitting(true);

    try {
      const resp = await apiFetch("/quiz/submit/", {
        method: "POST",
        headers: {
          "X-User": user.username,
        },
        body: {
          quiz_id: quiz.quizId,
          attempt_id: attemptId,
          is_correct: true,
        },
      });

      if (!resp.ok) {
        throw new Error(resp.body?.error || "Submission failed");
      }

      console.log("✅ Quiz submitted");
      sessionStorage.removeItem("attempt_id");
      setAttemptId(null);
    } catch (err) {
      console.error("❌ Submit quiz error:", err);
      alert(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  /* ================= LOADING STATE ================= */
  if (!quiz) {
    return <p style={{ padding: 20 }}>Loading quizzes…</p>;
  }

  /* ================= RENDER ================= */
  return (
    <>
      {/* Hidden webcam for behavior detection */}
      <Webcam
        ref={webcamRef}
        audio={false}
        screenshotFormat="image/jpeg"
        style={{ opacity: 0, position: "absolute" }}
      />

      <TableofContents
        disableTransform
        items={quizzes.map((q) => q.title)}
        onSelect={(label) =>
          setCurrentQuizIndex(
            quizzes.findIndex((q) => q.title === label)
          )
        }
      />

      <div className="quiz-builder">
        <main className="main-content">
          {/* PROBLEM */}
          <section className="problem-section">
            <h2 className="problem-title">{quiz.title}</h2>
            <hr className="problem-divider" />
            <h3 className="problem-label">Problem Statement</h3>
            <p className="problem-description">
              {quiz.problemStatement}
            </p>
          </section>

          {/* CODE EDITOR */}
          <section className="code-editor-wrapper">
            <CodeEditor
              initialCode={displayedCode}
              onChange={(code) => setEditedCode(quiz.key, code)}
              editorHeight="420px"
              outputHeight="220px"
            />
          </section>

          {/* SUBMIT */}
          <div className="submit-bar">
            <button
              className="submit-btn"
              onClick={handleSubmitQuiz}
              disabled={submitting || !attemptId}
            >
              {submitting
                ? "Submitting..."
                : !attemptId
                ? "Preparing session..."
                : "Submit Quiz"}
            </button>
          </div>

          {score && <strong>Result: {score}</strong>}
        </main>
      </div>

      <HintModal
        open={openHintModal}
        onClose={() => setOpenHintModal(false)}
        quizId={csvQuizId}
      />

      <MotivationModal
        open={openMotivationModal}
        onClose={() => setOpenMotivationModal(false)}
        severity={latestSeverity}
      />
    </>
  );
}
