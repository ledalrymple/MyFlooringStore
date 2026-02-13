import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

const ToastContext = createContext(null);

let idCounter = 0;
const nextId = () => {
  idCounter += 1;
  return idCounter;
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  };

  const addToast = ({ message, type = "info", duration = 4000 }) => {
    if (!message) return;
    const id = nextId();
    setToasts((prev) => [...prev, { id, message, type }]);
    const timer = setTimeout(() => removeToast(id), duration);
    timers.current.set(id, timer);
    return id;
  };

  const value = useMemo(() => ({ addToast, removeToast }), []);

  useEffect(() => {
    const handler = (event) => {
      const detail = event?.detail || {};
      const status = detail.status || 0;
      const shouldToast = status >= 500 || status === 0 || status === 429 || status === 403 || status === 401;
      if (!shouldToast) return;
      const msg =
        detail.message ||
        (status === 0 ? "Network error. Please check your connection." : "Something went wrong. Please try again.");
      addToast({ message: msg, type: status === 0 ? "warning" : "error" });
    };
    window.addEventListener("app-global-error", handler);
    return () => window.removeEventListener("app-global-error", handler);
  }, []);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={removeToast} />
    </ToastContext.Provider>
  );
}

export const useToasts = () => useContext(ToastContext);

function ToastViewport({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div
      style={{
        position: "fixed",
        top: "12px",
        right: "12px",
        zIndex: 2100,
        display: "flex",
        flexDirection: "column",
        gap: "0.4rem",
        maxWidth: "320px",
      }}
    >
      {toasts.map((toast) => {
        const bg =
          toast.type === "error"
            ? "rgba(179, 38, 38, 0.95)"
            : toast.type === "warning"
            ? "rgba(204, 128, 0, 0.95)"
            : "rgba(10, 109, 196, 0.95)";
        return (
          <div
            key={toast.id}
            className="auth-card"
            style={{
              background: bg,
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.18)",
              boxShadow: "0 6px 16px rgba(0,0,0,0.35)",
              padding: "0.55rem 0.75rem",
              borderRadius: "10px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "0.5rem",
            }}
          >
            <span style={{ fontWeight: 700, fontSize: "0.95rem" }}>{toast.message}</span>
            <button
              type="button"
              className="btn"
              onClick={() => onDismiss(toast.id)}
              title="Dismiss"
              aria-label="Dismiss toast"
              style={{
                padding: "0 0.35rem",
                minWidth: "auto",
                color: "#fff",
                border: "1px solid rgba(255,255,255,0.3)",
              }}
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
