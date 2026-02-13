import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "object",
  "embed",
  "[tabindex]:not([tabindex='-1'])",
  "[contenteditable='true']",
].join(",");

const SIZE_CLASS = {
  sm: "max-w-xl",
  md: "max-w-2xl",
  lg: "max-w-4xl",
};

const getFocusableElements = (container) => {
  if (!container) return [];
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
    if (!(el instanceof HTMLElement)) return false;
    if (el.getAttribute("aria-hidden") === "true") return false;
    return !el.hasAttribute("disabled");
  });
};

export default function AppModal({
  open = false,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  compact = false,
  closeOnBackdrop = true,
  closeOnEscape = true,
  isBusy = false,
  initialFocusRef,
  className = "",
  contentClassName = "",
}) {
  const panelRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    if (!panel) return undefined;

    const initialTarget =
      initialFocusRef?.current instanceof HTMLElement
        ? initialFocusRef.current
        : getFocusableElements(panel)[0] || panel;
    initialTarget.focus();

    const handleKeyDown = (event) => {
      if (event.key === "Escape" && closeOnEscape && !isBusy) {
        event.preventDefault();
        onCloseRef.current?.();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = getFocusableElements(panel);
      if (!focusable.length) {
        event.preventDefault();
        panel.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, closeOnEscape, isBusy, initialFocusRef]);

  if (!open) {
    return null;
  }

  const sizeClass = SIZE_CLASS[size] || SIZE_CLASS.md;
  const titleValue = title || "Dialog";
  const baseContentClasses = compact
    ? "px-3 py-3 sm:px-4"
    : "px-4 py-4 sm:px-5";
  const contentOverflowClass = contentClassName || "overflow-y-auto";

  return createPortal(
    <div
      className="fixed inset-0 z-[220] flex items-center justify-center bg-bg/75 p-3 sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (!closeOnBackdrop || isBusy) return;
        if (event.target === event.currentTarget) {
          onClose?.();
        }
      }}
    >
      <div
        ref={panelRef}
        className={`relative flex w-full ${sizeClass} max-h-[calc(100vh-1.5rem)] flex-col overflow-hidden rounded-lg border border-border/60 bg-surface text-text shadow-2xl ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
      >
        <div
          className={`flex items-center justify-between border-b border-border/50 ${compact ? "gap-2 px-3 py-2.5 sm:px-4" : "gap-3 px-4 py-3 sm:px-5"}`.trim()}
        >
          <div className="min-w-0">
            <h2
              id={titleId}
              className={`truncate font-semibold text-text ${compact ? "text-sm" : "text-base"}`.trim()}
            >
              {titleValue}
            </h2>
            {description ? (
              <p id={descriptionId} className="mt-1 text-xs text-muted">
                {description}
              </p>
            ) : null}
          </div>
          <button
            type="button"
            className={`inline-flex items-center justify-center rounded-md border border-border/60 bg-surface/70 text-text transition hover:border-accent/70 hover:bg-accent/10 disabled:cursor-not-allowed disabled:opacity-60 ${compact ? "h-7 w-7 text-xs" : "h-8 w-8 text-sm"}`.trim()}
            onClick={() => onClose?.()}
            aria-label="Close dialog"
            disabled={isBusy}
          >
            X
          </button>
        </div>

        <div
          className={`flex-1 ${baseContentClasses} ${contentOverflowClass}`.trim()}
        >
          {children}
        </div>

        {footer ? (
          <div
            className={`border-t border-border/50 ${compact ? "px-3 py-2.5 sm:px-4" : "px-4 py-3 sm:px-5"}`.trim()}
          >
            {footer}
          </div>
        ) : null}

        {isBusy ? (
          <div
            className="absolute inset-0 flex items-center justify-center bg-bg/45"
            aria-hidden="true"
          >
            <span
              className={`${compact ? "h-6 w-6" : "h-7 w-7"} animate-spin rounded-full border-2 border-accent/30 border-t-accent`.trim()}
            />
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}
