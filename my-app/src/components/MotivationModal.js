import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import "./MotivationModal.css";

// -------------------------------
// GLOBAL CONFETTI CANVAS
// -------------------------------
let confettiCanvas = null;
let confettiInstance = null;

if (typeof window !== "undefined") {
  if (!document.getElementById("confetti-layer")) {
    confettiCanvas = document.createElement("canvas");
    confettiCanvas.id = "confetti-layer";
    confettiCanvas.style.position = "fixed";
    confettiCanvas.style.top = "0";
    confettiCanvas.style.left = "0";
    confettiCanvas.style.width = "100vw";
    confettiCanvas.style.height = "100vh";
    confettiCanvas.style.pointerEvents = "none";
    confettiCanvas.style.zIndex = "999999";
    document.body.appendChild(confettiCanvas);

    confettiInstance = confetti.create(confettiCanvas, {
      resize: true,
      useWorker: true,
    });
  }
}

export default function MotivationModal({ open, onClose, severity }) {
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open || !severity) return;

    // Load motivational message
    fetch("/data/motivations.csv")
      .then((res) => res.text())
      .then((text) => {
        text = text.replace(/^\uFEFF/, "");
        const rows = text.trim().split("\n").slice(1);

        let found = "Stay focused!";

        for (let line of rows) {
          const [sev, msg] = line.split(",");
          if (sev.trim() === severity.trim()) {
            found = msg.replace(/^"|"$/g, "");
            break;
          }
        }

        setMessage(found);
      });

    // -------------------------------
    // 🎉 SIDE-BY-SIDE POP BLASTS
    // -------------------------------
    setTimeout(() => {
      if (!confettiInstance) return;

      // LEFT blast
      confettiInstance({
        particleCount: 50,
        angle: 60,            // shoots diagonally UP-RIGHT
        spread: 55,
        startVelocity: 55,
        origin: { x: 0.15, y: 0.2 }, // left side
      });

      // RIGHT blast
      confettiInstance({
        particleCount: 50,
        angle: 120,           // shoots diagonally UP-LEFT
        spread: 55,
        startVelocity: 55,
        origin: { x: 0.85, y: 0.2 }, // right side
      });
    }, 150); // sync with popup animation
  }, [open, severity]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="motivation-box-upper"
          initial={{ opacity: 0, y: -25, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -25, scale: 0.9 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          onClick={onClose}
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
