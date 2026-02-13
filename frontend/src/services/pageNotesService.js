import api, { formatApiError } from "../utils/api";
import { getDefaultPageNotesModuleKey } from "../utils/pageNotesConfig";

const handleError = (error) => {
  throw formatApiError(error);
};

const safeParams = (params = {}) => {
  const normalized = {};
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    normalized[key] = value;
  });
  return normalized;
};

export async function listPageNotes(query = {}) {
  try {
    const response = await api.get("/api/page-notes", {
      params: safeParams({
        moduleKey: query.moduleKey || getDefaultPageNotesModuleKey(),
        pageId: query.pageId,
        status: query.status,
        q: query.q,
        limit: query.limit,
        page: query.page,
      }),
    });
    return response.data;
  } catch (error) {
    handleError(error);
  }
}

export async function createPageNote(payload = {}) {
  try {
    const response = await api.post("/api/page-notes", {
      moduleKey: payload.moduleKey || getDefaultPageNotesModuleKey(),
      pageId: payload.pageId,
      text: payload.text,
      priority: payload.priority,
      tags: payload.tags,
    });
    return response.data;
  } catch (error) {
    handleError(error);
  }
}

export async function updatePageNote(id, payload = {}) {
  try {
    const response = await api.patch(`/api/page-notes/${encodeURIComponent(id)}`, payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
}

export async function deletePageNote(id) {
  try {
    const response = await api.delete(`/api/page-notes/${encodeURIComponent(id)}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
}

export async function getPageNotesSummary({ moduleKey }) {
  try {
    const response = await api.get("/api/page-notes/summary", {
      params: safeParams({
        moduleKey: moduleKey || getDefaultPageNotesModuleKey(),
      }),
    });
    return response.data;
  } catch (error) {
    handleError(error);
  }
}

export default {
  listPageNotes,
  createPageNote,
  updatePageNote,
  deletePageNote,
  getPageNotesSummary,
};
