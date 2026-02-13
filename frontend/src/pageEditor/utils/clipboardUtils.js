const CLIPBOARD_KEY = "pageEditor.clipboard";

export const readClipboardElements = () => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CLIPBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const writeClipboardElements = (elements) => {
  if (typeof window === "undefined") return;
  try {
    const safeElements = Array.isArray(elements) ? elements : [];
    window.localStorage.setItem(CLIPBOARD_KEY, JSON.stringify(safeElements));
  } catch {
    // noop
  }
};

