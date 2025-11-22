import React, { useRef, useState, useEffect } from "react";
import Webcam from "react-webcam";
import { detectBehavior } from "../utils/behaviorAPI";

export default function Home({ onNavigate, user }) {
  const webcamRef = useRef(null);
  const [feedback, setFeedback] = useState(null);
  const [isRunning, setIsRunning] = useState(true);

  useEffect(() => {
    const interval = setInterval(async () => {
      if (!isRunning || !webcamRef.current) return;

      const screenshot = webcamRef.current.getScreenshot();
      if (!screenshot) return;

      const base64Data = screenshot.replace("data:image/jpeg;base64,", "");
      const result = await detectBehavior(base64Data);

      setFeedback(result);
    }, 1500); // every 1.5 sec

    return () => clearInterval(interval);
  }, [isRunning]);

  return (
    <section className="page page-home">
      <h1>Welcome to C++ ITS</h1>

      
    </section>
  );
}
