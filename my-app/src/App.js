import React, { useState, useEffect } from "react";
import "./App.css";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Modules from "./pages/Modules";
import ModuleBuilder from "./pages/ModuleBuilder";
import Quiz from "./pages/Quiz";
import QuizBuilder from "./pages/QuizBuilder";
import Profile from "./pages/Profile";
import BehaviorAnalytics from "./pages/BehaviorAnalytics";
import InstructorDashboard from "./pages/InstructorDashboard"; // ✅ ADD THIS

import Navbar from "./components/Navbar";
import UserSession from "./Query/UserSession";
import CameraPreview from "./components/CameraComponents/CameraPreview";

function App() {
  const [route, setRoute] = useState("home");
  const [user, setUser] = useState(null);
  const [moduleData, setModuleData] = useState(null);
  const [quizConfig, setQuizConfig] = useState(null);

  // 🔑 Load session ONCE
  useEffect(() => {
    const sessionUser = UserSession.getUser();
    if (sessionUser) setUser(sessionUser);
  }, []);

  useEffect(() => {
    console.log(`📍 Current page: ${route}`);
  }, [route]);

  const navigate = (to, opts = {}) => {
    if (to === "module" && opts.module) {
      setModuleData(opts.module);
    } else {
      setModuleData(null);
    }

    if ((to === "quiz" || to === "quiz-builder") && opts.quizConfig) {
      setQuizConfig(opts.quizConfig);
    } else {
      setQuizConfig(null);
    }

    setRoute(to);
  };

  const handleLogin = (u) => {
    UserSession.setUser(u);
    setUser(u);
    setRoute("home");
  };

  const handleLogout = () => {
    UserSession.clearUser();
    setUser(null);
    setRoute("home");
  };

  return (
    <div className="App-root">
      <Navbar
        onNavigate={navigate}
        user={user}
        onLogout={handleLogout}
        currentPage={route}
      />

      <main className="App-main">
        {route === "home" && <Home onNavigate={navigate} user={user} />}

        {route === "login" && (
          <Login onLogin={handleLogin} onNavigate={navigate} />
        )}

        {route === "register" && (
          <Register onRegister={handleLogin} onNavigate={navigate} />
        )}

        {route === "modules" && <Modules onNavigate={navigate} user={user} />}

        {route === "module" && (
          <ModuleBuilder
            module={moduleData}
            onNavigate={navigate}
            user={user}
          />
        )}

        {route === "quiz" && (
          <Quiz quizConfig={quizConfig} onNavigate={navigate} />
        )}

        {route === "quiz-builder" && (
          <QuizBuilder quizConfig={quizConfig} onNavigate={navigate} />
        )}

        {route === "profile" && <Profile onNavigate={navigate} />}

        {route === "analytics" && (
          <BehaviorAnalytics onNavigate={navigate} />
        )}

        {/* 🔑 INSTRUCTOR DASHBOARD ROUTE (THIS WAS MISSING) */}
        {route === "instructor-dashboard" && user?.role === "instructor" && (
          <InstructorDashboard onNavigate={navigate} />
        )}

        <CameraPreview />
      </main>
    </div>
  );
}

export default App;
