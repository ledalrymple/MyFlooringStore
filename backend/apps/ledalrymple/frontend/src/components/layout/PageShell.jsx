export function PageShell({ children, full }) {
  return <div className={`page-shell${full ? " page-shell--full" : ""}`}>{children}</div>;
}

export function PageStack({ children, tight, center }) {
  const classes = ["page-stack"];
  if (tight) classes.push("page-stack--tight");
  if (center) classes.push("page-stack--center");
  return <div className={classes.join(" ")}>{children}</div>;
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="page-header">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        {actions}
      </div>
      {subtitle && <p className="muted" style={{ margin: 0 }}>{subtitle}</p>}
    </div>
  );
}
