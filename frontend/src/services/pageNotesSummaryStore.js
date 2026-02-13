import { getPageNotesSummary } from "./pageNotesService";
import { getDefaultPageNotesModuleKey } from "../utils/pageNotesConfig";

const CACHE = new Map();
const PROMISES = new Map();
const SUBSCRIBERS = new Map();

const normalizeModuleKey = (moduleKey) =>
  (moduleKey || getDefaultPageNotesModuleKey()).trim();

const buildMap = (list) => {
  const map = {};
  if (!Array.isArray(list)) return map;
  for (const entry of list) {
    if (!entry || !entry.pageId) continue;
    map[entry.pageId] = Number(entry.openCount) || 0;
  }
  return map;
};

const notifySubscribers = (moduleKey, payload) => {
  const key = normalizeModuleKey(moduleKey);
  const listeners = SUBSCRIBERS.get(key);
  if (!listeners || !listeners.size) return;
  listeners.forEach((cb) => {
    try {
      cb(payload);
    } catch (err) {
      if (import.meta.env?.DEV) {
        // eslint-disable-next-line no-console
        console.error("[pageNotesSummaryStore] subscriber error", err);
      }
    }
  });
};

const fetchSummary = async (moduleKey, force = false) => {
  const key = normalizeModuleKey(moduleKey);
  if (!force && CACHE.has(key)) {
    return CACHE.get(key);
  }
  if (!force && PROMISES.has(key)) {
    return PROMISES.get(key);
  }
  const promise = getPageNotesSummary({ moduleKey: key })
    .then((list) => {
      const payload = buildMap(list);
      CACHE.set(key, payload);
      notifySubscribers(key, payload);
      PROMISES.delete(key);
      return payload;
    })
    .catch((error) => {
      PROMISES.delete(key);
      if (import.meta.env?.DEV) {
        // eslint-disable-next-line no-console
        console.error("[pageNotesSummaryStore] fetch failed", error);
      }
      throw error;
    });
  PROMISES.set(key, promise);
  return promise;
};

export const subscribePageNotesSummary = (moduleKey, callback) => {
  const key = normalizeModuleKey(moduleKey);
  if (!SUBSCRIBERS.has(key)) {
    SUBSCRIBERS.set(key, new Set());
  }
  const listeners = SUBSCRIBERS.get(key);
  listeners.add(callback);
  const cached = CACHE.get(key);
  if (cached) {
    callback(cached);
  } else {
    fetchSummary(key).catch(() => {});
  }
  return () => {
    listeners.delete(callback);
    if (!listeners.size) {
      SUBSCRIBERS.delete(key);
    }
  };
};

export const refreshPageNotesSummary = (moduleKey) => {
  const key = normalizeModuleKey(moduleKey);
  return fetchSummary(key, true).catch(() => {});
};

export default {
  subscribePageNotesSummary,
  refreshPageNotesSummary,
};
