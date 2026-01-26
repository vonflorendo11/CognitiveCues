// src/pages/Home.js
import React from "react";

export default function Home({ onNavigate, user }) {
  return (
    <section className="page page-home">
      {/* HERO CARD */}
      <div className="home-hero">
        <h1>Welcome to CognitiveCues</h1>

        <p className="home-subtitle">
          CognitiveCues is a learning support platform designed to
          <strong> detect self-handicapping behaviors</strong> in students
          during programming activities using computer vision and machine
          learning.
        </p>

        <div className="home-actions">
          <button className="btn primary" onClick={() => onNavigate("modules")}>
            Go to Modules
          </button>

          <button className="btn secondary" onClick={() => onNavigate("quiz")}>
            Start Quiz
          </button>
        </div>
      </div>

      {/* INFO CARDS */}
      <div className="home-cards">
        <div className="home-card">
          <h3>📘 Learn C++</h3>
          <p>
            Study structured C++ lessons with interactive examples and runnable
            code editors.
          </p>
        </div>

        <div className="home-card">
          <h3>🎥 Behavior-Aware</h3>
          <p>
            Behavioral analysis is activated only during learning and quiz
            sessions to ensure contextual accuracy.
          </p>
        </div>

        <div className="home-card">
          <h3>📊 Analytics</h3>
          <p>
            Instructors can review severity trends and behavioral summaries
            through the analytics dashboard.
          </p>
        </div>
      </div>
    </section>
  );
}
