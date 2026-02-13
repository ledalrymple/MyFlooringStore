import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const isMobileDevice = () => {
  if (typeof navigator === "undefined") return false;
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent || ""
  );
};

const createRecognition = () => {
  if (typeof window === "undefined") return null;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    return null;
  }
  const recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "en-US";
  return recognition;
};

export default function VoiceNoteModal({ isOpen, onClose, onSave, initialText = "" }) {
  const [noteText, setNoteText] = useState("");
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);
  const processedResultCountRef = useRef(0);
  const restartAttemptsRef = useRef(0);
  const lastProcessedIndexRef = useRef(0);

  const supportSpeech = useMemo(() => {
    if (typeof window === "undefined") return false;
    return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  }, []);

  const stopRecognition = useCallback(() => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      try {
        recognition.stop();
      } catch {
        // ignore already stopped
      }
    }
    recognitionRef.current = null;
    processedResultCountRef.current = 0;
    restartAttemptsRef.current = 0;
    lastProcessedIndexRef.current = 0;
    setListening(false);
  }, []);

  const startRecognition = useCallback(() => {
    if (!isOpen || !supportSpeech) return;
    const existing = recognitionRef.current;
    if (existing) {
      try {
        existing.start();
        setListening(true);
        return;
      } catch {
        // already running
      }
    }

    const recognition = createRecognition();
    if (!recognition) return;

    recognitionRef.current = recognition;
    processedResultCountRef.current = 0;
    lastProcessedIndexRef.current = 0;

    recognition.onresult = (event) => {
      const finals = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          const transcript = result[0]?.transcript || "";
          if (transcript) {
            finals.push(transcript.trim());
          }
        }
      }
      if (!finals.length) {
        return;
      }
      for (let i = lastProcessedIndexRef.current; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) {
          const transcript = result[0]?.transcript || "";
          if (transcript) {
            setNoteText((prev) => `${prev} ${transcript.trim()}`.trim());
          }
        }
      }
      lastProcessedIndexRef.current = event.results.length;
    };

    recognition.onerror = (event) => {
      // Gracefully log errors
      console.warn("Voice note recognition error", event.error);
    };

    recognition.onend = () => {
      setListening(false);
      if (isOpen && isMobileDevice() && restartAttemptsRef.current < 1) {
        restartAttemptsRef.current += 1;
        startRecognition();
      }
    };

    try {
      recognition.start();
      setListening(true);
    } catch (error) {
      console.warn("Voice note recognition start failed", error);
    }
  }, [isOpen, supportSpeech]);

  useEffect(() => {
    if (isOpen) {
      setNoteText(initialText);
      if (isMobileDevice()) {
        startRecognition();
      }
    } else {
      stopRecognition();
    }

    return () => {
      stopRecognition();
    };
  }, [isOpen, startRecognition, stopRecognition, initialText]);

  const handleTextareaChange = (event) => {
    setNoteText(event.target.value);
  };

  const handleSave = () => {
    if (typeof onSave === "function") {
      onSave(noteText.trim());
    }
    onClose?.();
  };

  const manualControl = () => {
    if (listening) {
      stopRecognition();
      return;
    }
    startRecognition();
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: "fixed",
        inset: "var(--dashboard-modal-top-offset, 0px) 0 0 0",
        background: "rgba(15, 23, 42, 0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 999,
        padding: "1rem",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Voice note modal"
        onClick={(event) => event.stopPropagation()}
        style={{
          width: "min(520px, 100%)",
          transform: "translateX(var(--dashboard-modal-shift-x, 0px))",
          background: "rgba(15, 23, 42, 0.95)",
          borderRadius: "12px",
          border: "1px solid rgba(148, 163, 184, 0.5)",
          padding: "1rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.75rem",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0, color: "#e5e7eb", fontSize: "1rem" }}>Voice note</h3>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: "none",
              background: "transparent",
              color: "#e5e7eb",
              fontSize: "1.25rem",
              cursor: "pointer",
            }}
          >
            ×
          </button>
        </div>
        <textarea
          rows={4}
          value={noteText}
          onChange={handleTextareaChange}
          placeholder="Speak or type your note"
          style={{
            width: "100%",
            borderRadius: "10px",
            border: "1px solid rgba(148, 163, 184, 0.5)",
            background: "rgba(15, 23, 42, 0.85)",
            color: "#e5e7eb",
            padding: "0.65rem",
            fontSize: "0.9rem",
          }}
        />
        <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
          {supportSpeech && (
            <button
              type="button"
              onClick={manualControl}
              style={{
                borderRadius: "999px",
                padding: "0.35rem 0.75rem",
                border: "1px solid rgba(0, 196, 255, 0.6)",
                background: listening ? "rgba(248, 113, 113, 0.3)" : "rgba(8, 47, 73, 0.9)",
                color: "#e0f2fe",
                cursor: "pointer",
              }}
            >
              {listening ? "Stop listening" : "Start listening"}
            </button>
          )}
          {!supportSpeech && (
            <span style={{ color: "#fbbf24", fontSize: "0.8rem" }}>
              Speech recognition is not supported in this browser.
            </span>
          )}
          <span style={{ color: "#9ca3af", fontSize: "0.8rem" }}>
            {listening ? "Listening..." : "Idle"}
          </span>
        </div>
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem" }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              borderRadius: "999px",
              padding: "0.35rem 0.8rem",
              border: "1px solid rgba(148, 163, 184, 0.5)",
              background: "transparent",
              color: "#e5e7eb",
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            style={{
              borderRadius: "999px",
              padding: "0.35rem 0.8rem",
              border: "1px solid rgba(0, 196, 255, 0.7)",
              background: "rgba(8, 47, 73, 0.9)",
              color: "#e0f2fe",
              cursor: "pointer",
            }}
          >
            Save note
          </button>
        </div>
      </div>
    </div>
  );
}
