// src/Query/GetQuizes.js
import { apiFetch } from "../config/api";

export default async function getQuiz(difficulty, number) {
  const resp = await apiFetch(
    `/quizzes/?quiz_difficulty=${difficulty}&quiz_number=${number}`,
    { method: "GET" }
  );

  if (!resp.ok) {
    throw new Error(resp.body?.error || "Failed to fetch quiz");
  }

  // ✅ RETURN THE FULL BACKEND PAYLOAD
  return resp.body;
}
