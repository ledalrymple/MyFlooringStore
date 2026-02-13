export default function PopupTemplate({
  visible,
  title,
  size = "md",
  maxWidth,
  onClose,
  actions,
  children,
}) {
  if (!visible) return null;
  const sizeClass = `admin-popup__panel--${size}`;
  return (
    <div className="admin-popup admin-popup--visible" role="dialog" aria-modal="true">
      <div className={`admin-popup__panel ${sizeClass}`} style={maxWidth ? { width: maxWidth } : undefined}>
        <div className="admin-popup__header" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h4 style={{ margin: 0 }}>{title}</h4>
          <button className="btn ghost" type="button" onClick={onClose} aria-label="Close">
            ?
          </button>
        </div>
        <div className="admin-popup__body">{children}</div>
        {actions && <div className="admin-popup__footer">{actions}</div>}
      </div>
    </div>
  );
}
