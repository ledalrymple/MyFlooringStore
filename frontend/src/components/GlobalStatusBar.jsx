import { useEffect, useState } from "react";

export default function GlobalStatusBar() {
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 2000,
        background: "rgba(181, 44, 44, 0.9)",
        color: "#fff",
        padding: "0.4rem 0.8rem",
        textAlign: "center",
        fontWeight: 700,
        boxShadow: "0 2px 10px rgba(0,0,0,0.35)",
      }}
    >
      You are offline. Some actions may not work until connection is restored.
    </div>
  );
}
