import React from "react";
import PropTypes from "prop-types";
import "./Navbar.css";

export default function Navbar({ onNavigate, user, onLogout, currentPage }) {
  const isInstructor =
    !!user && (user.role === "instructor" || user.is_instructor === true);

  const isStudent = !!user && !isInstructor;

  const navItem = (id, label) => (
    <button
      key={id}
      className={`nav-btn ${currentPage === id ? "active" : ""}`}
      onClick={() => onNavigate(id)}
      aria-current={currentPage === id ? "page" : undefined}
    >
      {label}
    </button>
  );

  return (
    <header className="site-navbar">
      <div className="brand" onClick={() => onNavigate("home")}>
        CognitiveCues
      </div>

      <nav className="nav-links">
        {navItem("home", "Home")}
        {navItem("modules", "Modules")}

        {/* STUDENT ONLY */}
        {isStudent && navItem("quiz", "Quiz")}

        {navItem("analytics", "Analytics")}

        {/* 🔑 INSTRUCTOR ONLY */}
        {isInstructor &&
          navItem("instructor-dashboard", "Instructor Dashboard")}
      </nav>

      <div className="actions">
        {user ? (
          <>
            <div className="user-block">
              <div className="user-name">
                {user.full_name || user.username}
              </div>
              <div className="user-role">{user.role}</div>
            </div>

            <button className="btn logout" onClick={onLogout}>
              Logout
            </button>
          </>
        ) : (
          <>
            <button className="btn" onClick={() => onNavigate("login")}>
              Sign in
            </button>
            <button className="btn" onClick={() => onNavigate("register")}>
              Register
            </button>
          </>
        )}
      </div>
    </header>
  );
}

Navbar.propTypes = {
  onNavigate: PropTypes.func.isRequired,
  user: PropTypes.object,
  onLogout: PropTypes.func.isRequired,
  currentPage: PropTypes.string,
};
