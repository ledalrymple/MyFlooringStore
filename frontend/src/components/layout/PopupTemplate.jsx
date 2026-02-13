import React from "react";
import ReactDOM from "react-dom";

const parseMaxWidth = (input, fallback = "520px") => {
  if (!input) return fallback;
  if (typeof input === "number") return `${input}px`;
  return input;
};

export default function PopupTemplate({
  title,
  children,
  actions = [],
  maxWidth,
  size,
  visible = false,
  onClose,
  actionsClassName = "",
  headerActions = null,
}) {
  const visibilityClass = visible ? "admin-popup--visible" : "admin-popup--hidden";
  const finalMaxWidth = parseMaxWidth(maxWidth);
  const numericWidth = parseInt(finalMaxWidth, 10);
  const maxWidthClass =
    numericWidth && !Number.isNaN(numericWidth) ? `admin-popup--max-${numericWidth}` : "";
  const sizeClass = !maxWidth && size ? `admin-popup--${size}` : "";
  const popupStyle = {
    width: `min(92vw, ${finalMaxWidth})`,
    maxWidth: finalMaxWidth,
    maxHeight: numericWidth && numericWidth >= 640 ? "78vh" : "85vh",
  };

  const popup = (
    <div
      className={`admin-popup ${visibilityClass} ${maxWidthClass} ${sizeClass}`.trim()}
    >
      <div className="admin-popup__panel" style={maxWidth ? popupStyle : undefined}>
        <div className="admin-popup__header">
          <div style={{ display: "inline-flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
            <h4 style={{ margin: 0 }}>{title}</h4>
            {headerActions}
          </div>
          <button
            type="button"
            className="btn admin-popup__close"
            onClick={onClose}
            aria-label="Close popup"
            title="Close"
          >
            <span aria-hidden="true">X</span>
          </button>
        </div>
        <div className="admin-popup__body">
          {children}
        </div>
        {actions.length > 0 && (
          <div className={`admin-popup__footer ${actionsClassName}`.trim()}>
            {actions.map((action, idx) =>
              action ? (
                <React.Fragment key={`popup-action-${idx}`}>{action}</React.Fragment>
              ) : null
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return popup;
  }

  return ReactDOM.createPortal(popup, document.body);
}
