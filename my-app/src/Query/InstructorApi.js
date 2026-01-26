// src/Query/InstructorApi.js
import { apiFetch } from "../config/api";
import UserSession from "./UserSession";

/**
 * Get all students linked to the current instructor.
 * Returns { students: [...] }
 */
async function getStudents() {
  const user = UserSession.getUser();
  const username = user?.username || null;

  const resp = await apiFetch("/instructor/students/", {
    method: "GET",
    username,
  });

  if (!resp.ok) {
    throw new Error(resp.data?.detail || resp.data || "Failed to load students");
  }

  return resp.data;
}

/**
 * Link/add a student to the current instructor.
 * payload: { student_username }
 */
async function addStudent(payload) {
  const user = UserSession.getUser();
  const username = user?.username || null;

  const resp = await apiFetch("/instructor/add-student/", {
    method: "POST",
    username,
    body: {
      student_username: payload.student_username,
      student_id: payload.student_id || null,
    },
  });

  if (!resp.ok) {
    throw new Error(resp.data?.detail || resp.data || "Failed to add student");
  }

  return resp.data;
}

/**
 * Send feedback to a student.
 * payload: { student_username, type: 'motivation' | 'hint', message }
 */
async function sendFeedback(payload) {
  const user = UserSession.getUser();
  const username = user?.username || null;

  const resp = await apiFetch("/instructor/send-feedback/", {
    method: "POST",
    username,
    body: {
      student_username: payload.student_username,
      type: payload.type,
      message: payload.message || "",
    },
  });

  if (!resp.ok) {
    throw new Error(resp.data?.detail || resp.data || "Failed to send feedback");
  }

  return resp.data;
}

/**
 * Get recent behavior logs for a given student (linked to this instructor).
 * Returns { student: <username>, logs: [ {id, severity, score, source, timestamp, details...}, ... ] }
 */
async function getStudentLogs(studentUsername) {
  const user = UserSession.getUser();
  const username = user?.username || null;

  const resp = await apiFetch(
    `/instructor/student-logs/?student_username=${encodeURIComponent(
      studentUsername
    )}`,
    {
      method: "GET",
      username,
    }
  );

  if (!resp.ok) {
    throw new Error(resp.data?.detail || resp.data || "Failed to load logs");
  }

  return resp.data;
}

const InstructorApi = {
  getStudents,
  addStudent,
  sendFeedback,
  getStudentLogs,
};

export default InstructorApi;
