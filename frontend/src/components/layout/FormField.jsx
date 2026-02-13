export const FIELD_CONTROL_CLASS =
  "w-full rounded-md border border-border/60 bg-surface/70 px-3 py-2 text-sm text-text shadow-sm outline-none transition focus:border-accent/70 focus:ring-2 focus:ring-accent/25 disabled:cursor-not-allowed disabled:opacity-60";

export default function FormField({
  id,
  label,
  required = false,
  helpText = "",
  error = "",
  children,
  className = "",
  density = "default",
}) {
  const compact = density === "compact";
  return (
    <div className={`flex flex-col ${compact ? "gap-1" : "gap-1.5"} ${className}`.trim()}>
      <label
        htmlFor={id}
        className={`flex items-center gap-1 font-semibold text-muted ${compact ? "text-sm" : "text-xs uppercase tracking-wide"}`.trim()}
      >
        <span>{label}</span>
        {required ? <span className="text-danger">*</span> : null}
      </label>

      {children}

      {error ? (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : helpText ? (
        <p className="text-xs text-muted">{helpText}</p>
      ) : null}
    </div>
  );
}
