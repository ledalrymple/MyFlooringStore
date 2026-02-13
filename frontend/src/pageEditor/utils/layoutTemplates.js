export const TEMPLATE_STORAGE_KEY = "pageEditor.templates.v1";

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

const readRawTemplates = () => {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(TEMPLATE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeRawTemplates = (templates) => {
  if (typeof window === "undefined") return;
  try {
    const safeTemplates = Array.isArray(templates) ? templates : [];
    window.localStorage.setItem(TEMPLATE_STORAGE_KEY, JSON.stringify(safeTemplates));
  } catch {
    // noop
  }
};

const normalizeName = (name) => String(name || "").trim();

export const saveTemplate = (name, config, options = {}) => {
  const templateName = normalizeName(name);
  if (!templateName || !config || typeof config !== "object") {
    return null;
  }

  const pageId = typeof options.pageId === "string" ? options.pageId.trim() : "";
  const scope = options.scope === "global" ? "global" : "page";
  const now = new Date().toISOString();
  const id =
    options.id ||
    `${scope === "global" ? "global" : pageId || "page"}-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

  const nextTemplate = {
    id,
    name: templateName,
    scope,
    pageId: scope === "global" ? "" : pageId,
    createdAt: now,
    updatedAt: now,
    config: deepClone(config),
  };

  const current = readRawTemplates();
  current.push(nextTemplate);
  writeRawTemplates(current);
  return nextTemplate;
};

export const listTemplates = (options = {}) => {
  const pageId = typeof options.pageId === "string" ? options.pageId.trim() : "";
  const templates = readRawTemplates();
  return templates
    .filter((item) => {
      if (!item || typeof item !== "object") return false;
      if (item.scope === "global") return true;
      return !pageId || String(item.pageId || "") === pageId;
    })
    .sort((left, right) => {
      const timeA = Date.parse(left?.updatedAt || left?.createdAt || 0) || 0;
      const timeB = Date.parse(right?.updatedAt || right?.createdAt || 0) || 0;
      if (timeA !== timeB) return timeB - timeA;
      return String(left?.name || "").localeCompare(String(right?.name || ""));
    });
};

export const loadTemplate = (id) => {
  if (!id) return null;
  const templates = readRawTemplates();
  const found = templates.find((item) => item?.id === id);
  if (!found) return null;
  return {
    ...found,
    config: deepClone(found.config || {}),
  };
};

export const deleteTemplate = (id) => {
  if (!id) return false;
  const templates = readRawTemplates();
  const next = templates.filter((item) => item?.id !== id);
  if (next.length === templates.length) return false;
  writeRawTemplates(next);
  return true;
};
