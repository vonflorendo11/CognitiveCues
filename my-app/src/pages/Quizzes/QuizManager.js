// src/quizzes/QuizManager.js
import getQuiz from "../../Query/GetQuizes";

const quizDefinitions = [
  { difficulty: "A", number: 1 },
  { difficulty: "A", number: 2 },
  { difficulty: "A", number: 3 },
  { difficulty: "B", number: 1 },
  { difficulty: "B", number: 2 },
  { difficulty: "B", number: 3 },
  { difficulty: "C", number: 1 },
  { difficulty: "C", number: 2 },
  { difficulty: "C", number: 3 },
];

const quizMap = new Map();

export async function loadAllQuizzes() {
  const promises = quizDefinitions.map(async ({ difficulty, number }) => {
    const key = `${difficulty}${number}`;

    try {
      const quizData = await getQuiz(difficulty, number);
      console.log("🧪 RAW quizData from backend:", quizData);
      const existing = quizMap.get(key);

      quizMap.set(key, {
        quizId: Number(quizData.quizId), // ✅ NOW CORRECT
        key,
        difficulty,
        number,

        // ✅ MATCH BACKEND KEYS
        title: quizData.title,
        problemStatement: quizData.question,
        initialCode: quizData.initialCode || "",

        editedCode: existing?.editedCode || "",
      });

      console.log(`✅ Loaded quiz ${key} → DB id ${quizData.quizId}`);
    } catch (err) {
      console.error(`❌ Failed to load quiz ${key}:`, err);
    }
  });

  await Promise.all(promises);

  console.table(
    Array.from(quizMap.values()).map(q => ({
      quizId: q.quizId,
      key: q.key,
      difficulty: q.difficulty,
      number: q.number,
    }))
  );

  return quizMap;
}

export function getAllQuizzes() {
  return Array.from(quizMap.values());
}

export function getQuizById(key) {
  return quizMap.get(key);
}

export function setEditedCode(key, code) {
  const quiz = quizMap.get(key);
  if (!quiz) return;
  quizMap.set(key, { ...quiz, editedCode: code });
}
