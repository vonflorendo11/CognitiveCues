// src/pages/ModuleBuilder.js
import React, { useState } from "react";
import TableofContents from "../components/TableofContents";
import PDFviewer from "../components/PDFviewer";
import CodeEditor from "../components/CodeEditor";
import "./ModuleBuilder.css";

export default function ModuleBuilder({ module, onNavigate }) {
  const [isTocOpen, setIsTocOpen] = useState(false);
  const [fullscreenEditor, setFullscreenEditor] = useState(false);

  const {
    title = "Untitled Module",
    pdfUrl = "",
    initialCode = "",
    tocItems = [],
  } = module || {};

  const handleRunCode = async ({ code, input }) => {
    try {
      const response = await fetch("/api/compile/run/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_code: code, stdin: input }),
      });
      if (!response.ok) throw new Error("Compilation failed");
      return await response.json();
    } catch (error) {
      return { output: "Error: " + error.message };
    }
  };

  return (
    <>
      <TableofContents
        isOpen={isTocOpen}
        onToggle={() => setIsTocOpen(!isTocOpen)}
        items={tocItems}
      />

      <div className={`module-page ${fullscreenEditor ? "editor-fullscreen" : ""}`}>
        {/* HEADER */}
        <header className="module-header">
          <div>
            <h1 className="module-title">{title}</h1>
            <p className="module-subtitle">C++ Learning Module</p>
          </div>

          <div className="module-actions">
            <button className="btn secondary" onClick={() => setIsTocOpen(true)}>
              TOC
            </button>
            <button
              className="btn secondary"
              onClick={() => setFullscreenEditor(!fullscreenEditor)}
            >
              {fullscreenEditor ? "Exit Fullscreen" : "Fullscreen Editor"}
            </button>
            <button className="btn primary" onClick={() => onNavigate("modules")}>
              Back
            </button>
          </div>
        </header>

        {/* BODY */}
        <div className="module-body">
          {!fullscreenEditor && (
            <section className="module-panel pdf-panel">
              {pdfUrl ? (
                <PDFviewer pdfUrl={pdfUrl} />
              ) : (
                <div className="pdf-placeholder">No module content</div>
              )}
            </section>
          )}

          <section className="module-panel editor-panel">
            <div className="editor-header">
              Try It Yourself
            </div>

            <CodeEditor
              initialCode={initialCode}
              onSubmit={handleRunCode}
              editorHeight={fullscreenEditor ? "70vh" : "42vh"}
              outputHeight={fullscreenEditor ? "20vh" : "18vh"}
            />
          </section>
        </div>
      </div>
    </>
  );
}
