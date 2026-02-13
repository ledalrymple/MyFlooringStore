import React from "react";

export default function ListRowTemplate({
  title,
  subtitle,
  dateLabel,
  phoneLabel,
  meta,
  status,
  statusStyle,
  actions = [],
  className = "",
  actionsClassName = "",
  children,
  compact = false,
}) {
  if (process.env.NODE_ENV === "development") {
    if (className && className.includes("quote-row")) {
      // eslint-disable-next-line no-console
      console.log("ListRowTemplate quote props:", {
        title,
        subtitle,
        dateLabel,
        phoneLabel,
        meta,
        status,
      });
    }
  }
  const subtitles = [];
  if (subtitle) subtitles.push(subtitle);

  const explicitMeta = Array.isArray(meta)
    ? meta
    : meta
    ? [meta]
    : [];

  const metaItems = [
    ...(dateLabel ? [dateLabel] : []),
    ...(phoneLabel ? [phoneLabel] : []),
    ...explicitMeta,
  ];

  const hasMeta =
    subtitles.length +
      metaItems.length +
      (children ? 1 : 0) +
      (status ? 1 : 0) >
    0;

  const rowClassNames = [
    "customer-row",
    "inventory-row",
    "list-row-template",
    compact ? "list-row-template--compact" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const actionClassNames = [
    "customer-actions",
    "inventory-row-actions",
    "inventory-row-buttons",
    "list-row-template__actions",
    actionsClassName,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={rowClassNames}>
      <div className="customer-main list-row-template__main">
        <div className="inventory-row-head">
          {title && (
            <span
              className="customer-name"
              title={typeof title === "string" ? title : undefined}
            >
              {title}
            </span>
          )}
          {title && hasMeta && (
            <div className="inventory-row-head-spacer" />
          )}
        </div>

        {hasMeta && (
          <div className="inventory-row-meta list-row-template__details">
            {subtitles.map((entry, idx) => (
              <span
                key={`subtitle-${idx}`}
                className="list-row-template__detail"
              >
                {entry}
              </span>
            ))}

            {metaItems.map((entry, idx) => (
              <span
                key={`list-meta-${idx}`}
                className="list-row-template__detail"
              >
                {entry}
              </span>
            ))}

            {status && (
              <span className="inventory-row-status-block">
                <span
                  className="admin-card__pill"
                  style={statusStyle}
                >
                  {status}
                </span>
              </span>
            )}

            {children}
          </div>
        )}
      </div>

      {actions.length > 0 && (
        <div className={actionClassNames}>
          {actions.map((action, idx) =>
            action ? (
              <React.Fragment key={`action-${idx}`}>
                {action}
              </React.Fragment>
            ) : null
          )}
        </div>
      )}
    </div>
  );
}
