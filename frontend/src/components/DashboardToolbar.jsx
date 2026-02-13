import React from "react";

export default function DashboardToolbar({ controls, actions, className = "" }) {
  const classes = ["dashboard-toolbar", className].filter(Boolean).join(" ");
  return (
    <div className={classes}>
      <div className="dashboard-toolbar-controls">{controls}</div>
      {actions && <div className="dashboard-toolbar-actions">{actions}</div>}
    </div>
  );
}
