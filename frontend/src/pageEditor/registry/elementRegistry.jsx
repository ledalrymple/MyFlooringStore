const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const deepClone = (value) => {
  if (typeof structuredClone === "function") {
    try {
      return structuredClone(value);
    } catch {
      // noop
    }
  }
  return JSON.parse(JSON.stringify(value));
};

const ELEMENT_DEFINITIONS = {
  text: {
    type: "text",
    label: "Text",
    defaultLayout: { w: 260, h: 90 },
    defaultProps: { text: "Text block", style: { fontSize: 16, color: "#f8fafc", padding: 8 } },
  },
  button: {
    type: "button",
    label: "Button",
    defaultLayout: { w: 190, h: 54 },
    defaultProps: {
      text: "Button",
      href: "#",
      style: {
        fontSize: 14,
        color: "#ffffff",
        backgroundColor: "#2563eb",
        borderRadius: 8,
        padding: 10,
      },
    },
  },
  image: {
    type: "image",
    label: "Image",
    defaultLayout: { w: 260, h: 170 },
    defaultProps: {
      src: "",
      alt: "Image",
      objectFit: "cover",
      style: { borderRadius: 8 },
      placeholder: {
        title: "Images",
        thumbnailText: "Thumbnail",
        helperText: "Image module placeholder",
        tags: ["Vendor pic", "Main pic", "Label pic", "Box pic"],
        thumbWidth: 72,
        chipPrefix: "+",
      },
    },
  },
  divider: {
    type: "divider",
    label: "Divider",
    defaultLayout: { w: 340, h: 16 },
    defaultProps: { style: { borderColor: "#475569", borderWidth: 1 } },
  },
  spacer: {
    type: "spacer",
    label: "Spacer",
    defaultLayout: { w: 240, h: 60 },
    defaultProps: { style: { backgroundColor: "transparent" } },
  },
  container: {
    type: "container",
    label: "Container",
    defaultLayout: { w: 320, h: 200 },
    defaultProps: {
      text: "Container",
      style: {
        padding: 12,
        backgroundColor: "#0f172a",
        borderColor: "#334155",
        borderWidth: 1,
        borderRadius: 10,
      },
    },
  },
  input: {
    type: "input",
    label: "Input",
    defaultLayout: { w: 260, h: 86 },
    defaultProps: {
      label: "Field label",
      placeholder: "Enter value",
      width: 100,
      required: false,
      helperText: "",
      style: {
        padding: 8,
        fontSize: 13,
        color: "#e2e8f0",
      },
    },
  },
  select: {
    type: "select",
    label: "Select",
    defaultLayout: { w: 260, h: 90 },
    defaultProps: {
      label: "Select field",
      options: ["Option 1", "Option 2", "Option 3"],
      placeholder: "Choose option",
      style: {
        padding: 8,
        fontSize: 13,
        color: "#e2e8f0",
      },
    },
  },
  badge: {
    type: "badge",
    label: "Badge/Pill",
    defaultLayout: { w: 180, h: 44 },
    defaultProps: {
      text: "Badge",
      variant: "info",
      icon: "",
      style: {
        padding: 8,
        fontSize: 12,
      },
    },
  },
  card: {
    type: "card",
    label: "Card/Panel",
    defaultLayout: { w: 320, h: 180 },
    defaultProps: {
      title: "Panel title",
      padding: 12,
      border: "#334155",
      background: "#0f172a",
      style: {
        borderRadius: 10,
        fontSize: 13,
        color: "#e2e8f0",
      },
    },
  },
};

const BADGE_VARIANT_CLASSES = {
  info: "border-sky-500/60 bg-sky-500/20 text-sky-200",
  success: "border-emerald-500/60 bg-emerald-500/20 text-emerald-200",
  warn: "border-amber-500/70 bg-amber-500/20 text-amber-100",
  error: "border-red-500/70 bg-red-500/20 text-red-100",
};

export const ELEMENT_TYPES = Object.values(ELEMENT_DEFINITIONS).map((item) => ({
  type: item.type,
  label: item.label,
}));

export const getDefaultElement = (type) => {
  const fallback = ELEMENT_DEFINITIONS.text;
  const definition = ELEMENT_DEFINITIONS[type] || fallback;
  return {
    type: definition.type,
    label: definition.label,
    defaultLayout: deepClone(definition.defaultLayout),
    props: deepClone(definition.defaultProps),
  };
};

export const getInspectorSchema = (type) => {
  switch (type) {
    case "input":
      return ["label", "placeholder", "width", "required", "helperText"];
    case "select":
      return ["label", "placeholder", "options"];
    case "badge":
      return ["text", "variant", "icon"];
    case "card":
      return ["title", "padding", "border", "background"];
    default:
      return [];
  }
};

const buildContentStyle = (element) => {
  const style = element?.props?.style || {};
  return {
    width: "100%",
    height: "100%",
    padding: style.padding !== undefined ? `${Number(style.padding) || 0}px` : undefined,
    backgroundColor: style.backgroundColor || undefined,
    color: style.color || undefined,
    fontSize: style.fontSize ? `${Number(style.fontSize) || 14}px` : undefined,
    borderColor: style.borderColor || undefined,
    borderWidth:
      style.borderWidth !== undefined && style.borderWidth !== null
        ? `${Number(style.borderWidth) || 0}px`
        : undefined,
    borderStyle: style.borderWidth ? "solid" : undefined,
    borderRadius:
      style.borderRadius !== undefined && style.borderRadius !== null
        ? `${Number(style.borderRadius) || 0}px`
        : undefined,
  };
};

const getImagePlaceholderProps = (element) => {
  const placeholder = element?.props?.placeholder || {};
  const rawTags = Array.isArray(placeholder.tags)
    ? placeholder.tags
    : String(placeholder.tags || "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
  const tags = rawTags.length ? rawTags : ["Vendor pic", "Main pic", "Label pic", "Box pic"];
  return {
    title: placeholder.title || "Images",
    thumbnailText: placeholder.thumbnailText || "Thumbnail",
    helperText: placeholder.helperText || "Image module placeholder",
    tags,
    thumbWidth: clamp(Number(placeholder.thumbWidth) || 72, 48, 180),
    chipPrefix: typeof placeholder.chipPrefix === "string" ? placeholder.chipPrefix : "+",
  };
};

const renderInputPreview = (element) => {
  const label = element?.props?.label || "Field label";
  const placeholder = element?.props?.placeholder || "Enter value";
  const required = Boolean(element?.props?.required);
  const helperText = element?.props?.helperText || "";
  const width = clamp(Number(element?.props?.width) || 100, 20, 100);
  return (
    <div className="grid h-full w-full content-start gap-1 p-2 text-[11px] text-slate-300">
      <div className="inline-flex items-center gap-1 font-semibold text-slate-200">
        <span>{label}</span>
        {required ? <span className="text-red-300">*</span> : null}
      </div>
      <div
        className="rounded border border-slate-600/80 bg-slate-900/70 px-2 py-1.5 text-slate-400"
        style={{ width: `${width}%` }}
      >
        {placeholder}
      </div>
      {helperText ? <div className="text-[10px] text-slate-500">{helperText}</div> : null}
    </div>
  );
};

const renderSelectPreview = (element) => {
  const label = element?.props?.label || "Select field";
  const placeholder = element?.props?.placeholder || "Choose option";
  const options = Array.isArray(element?.props?.options)
    ? element.props.options
    : String(element?.props?.options || "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
  return (
    <div className="grid h-full w-full content-start gap-1 p-2 text-[11px] text-slate-300">
      <div className="font-semibold text-slate-200">{label}</div>
      <div className="flex items-center justify-between rounded border border-slate-600/80 bg-slate-900/70 px-2 py-1.5 text-slate-400">
        <span>{placeholder}</span>
        <span aria-hidden>v</span>
      </div>
      {options.length ? <div className="text-[10px] text-slate-500">{options.slice(0, 3).join(" | ")}</div> : null}
    </div>
  );
};

const renderBadgePreview = (element) => {
  const text = element?.props?.text || "Badge";
  const icon = element?.props?.icon || "";
  const variant = String(element?.props?.variant || "info");
  const className = BADGE_VARIANT_CLASSES[variant] || BADGE_VARIANT_CLASSES.info;
  return (
    <div className="flex h-full w-full items-center justify-center p-2">
      <span className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold ${className}`}>
        {icon ? <span>{icon}</span> : null}
        <span>{text}</span>
      </span>
    </div>
  );
};

const renderCardPreview = (element) => {
  const title = element?.props?.title || "Panel title";
  const padding = clamp(Number(element?.props?.padding) || 12, 0, 80);
  const border = element?.props?.border || "#334155";
  const background = element?.props?.background || "#0f172a";
  return (
    <div
      className="grid h-full w-full content-start gap-2 rounded border p-2"
      style={{
        padding: `${padding}px`,
        borderColor: border,
        backgroundColor: background,
      }}
    >
      <div className="text-xs font-semibold text-slate-100">{title}</div>
      <div className="rounded border border-dashed border-slate-500/60 p-2 text-[10px] text-slate-400">Card content</div>
    </div>
  );
};

export const renderElement = (element) => {
  const contentStyle = buildContentStyle(element);
  if (element?.type === "button") {
    const isInventoryCloseButton = element?.id === "inventory-popup-close-button";
    return (
      <div className={`flex h-full w-full items-center justify-center ${isInventoryCloseButton ? "" : "p-2"}`}>
        <button
          type="button"
          className={
            isInventoryCloseButton
              ? "inline-flex h-full w-full items-center justify-center rounded-md border border-slate-500/70 p-0 text-sm font-semibold leading-none text-center"
              : "inline-flex h-full w-full items-center justify-center rounded-md border border-slate-500/70 px-3 py-2 text-center text-sm font-semibold"
          }
          style={
            isInventoryCloseButton
              ? {
                  ...contentStyle,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  padding: 0,
                  lineHeight: 1,
                  textAlign: "center",
                }
              : {
                  ...contentStyle,
                  textAlign: "center",
                }
          }
        >
          {element.props?.text || "Button"}
        </button>
      </div>
    );
  }
  if (element?.type === "image") {
    if (element.props?.src) {
      return (
        <img
          src={element.props.src}
          alt={element.props?.alt || "Image"}
          className="h-full w-full"
          style={{
            objectFit: element.props?.objectFit || "cover",
            borderRadius: contentStyle.borderRadius,
            borderColor: contentStyle.borderColor,
            borderWidth: contentStyle.borderWidth,
            borderStyle: contentStyle.borderStyle,
          }}
        />
      );
    }
    const placeholderProps = getImagePlaceholderProps(element);
    return (
      <div
        className="grid h-full w-full gap-2 rounded-md border border-dashed border-slate-600/80 bg-slate-900/45 p-2"
        style={{
          gridTemplateColumns: `${placeholderProps.thumbWidth}px minmax(0,1fr)`,
          borderRadius: contentStyle.borderRadius,
          borderColor: contentStyle.borderColor,
          borderWidth: contentStyle.borderWidth,
          borderStyle: "dashed",
          backgroundColor: contentStyle.backgroundColor,
          padding: contentStyle.padding,
        }}
      >
        <div className="flex h-full items-center justify-center rounded border border-slate-600/80 bg-slate-950/60 text-[10px] text-slate-400">
          {placeholderProps.thumbnailText}
        </div>
        <div className="grid content-start gap-1.5">
          <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{placeholderProps.title}</div>
          <div className="flex flex-wrap gap-1">
            {placeholderProps.tags.map((label) => (
              <span
                key={label}
                className="inline-flex items-center rounded-full border border-slate-600/80 bg-slate-900/70 px-2 py-0.5 text-[10px] text-slate-300"
              >
                {placeholderProps.chipPrefix ? `${placeholderProps.chipPrefix} ` : ""}
                {label}
              </span>
            ))}
          </div>
          <div className="text-[10px] text-slate-500">{placeholderProps.helperText}</div>
        </div>
      </div>
    );
  }
  if (element?.type === "divider") {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div
          style={{
            width: "100%",
            height: `${Number(element.props?.style?.borderWidth ?? 1) || 1}px`,
            backgroundColor: element.props?.style?.borderColor || "#475569",
          }}
        />
      </div>
    );
  }
  if (element?.type === "spacer") {
    return <div className="h-full w-full border border-dashed border-slate-600/70 bg-slate-800/40" />;
  }
  if (element?.type === "container") {
    const fieldMeta = element.props?.formField;
    if (fieldMeta) {
      const hasValue =
        fieldMeta.value !== undefined &&
        fieldMeta.value !== null &&
        String(fieldMeta.value).trim() !== "";
      return (
        <div className="grid h-full w-full content-start gap-2 text-xs" style={contentStyle}>
          <div className="font-semibold text-slate-200">{fieldMeta.label || element.props?.text || "Field"}</div>
          {fieldMeta.inputType === "checkbox" ? (
            <div className="inline-flex items-center gap-2 rounded border border-slate-600/70 bg-slate-900/65 px-2 py-1">
              <span className="inline-block h-3.5 w-3.5 rounded border border-slate-500">{fieldMeta.value ? "x" : ""}</span>
              <span className="text-[11px] text-slate-300">{fieldMeta.value ? "Checked" : "Unchecked"}</span>
            </div>
          ) : fieldMeta.inputType === "select" ? (
            <div className="flex items-center justify-between rounded border border-slate-600/70 bg-slate-900/65 px-2 py-1.5 text-[11px] text-slate-300">
              <span>{hasValue ? String(fieldMeta.value) : fieldMeta.placeholder || "Select option"}</span>
              <span aria-hidden>v</span>
            </div>
          ) : (
            <div className="rounded border border-slate-600/70 bg-slate-900/65 px-2 py-1.5 text-[11px] text-slate-400">
              {hasValue ? String(fieldMeta.value) : fieldMeta.placeholder || "Input"}
            </div>
          )}
        </div>
      );
    }
    return (
      <div className="h-full w-full text-sm" style={contentStyle}>
        {element.props?.text || "Container"}
      </div>
    );
  }
  if (element?.type === "input") {
    return renderInputPreview(element);
  }
  if (element?.type === "select") {
    return renderSelectPreview(element);
  }
  if (element?.type === "badge") {
    return renderBadgePreview(element);
  }
  if (element?.type === "card") {
    return renderCardPreview(element);
  }
  return (
    <div className="h-full w-full text-sm leading-snug" style={contentStyle}>
      {element?.props?.text || "Text block"}
    </div>
  );
};

