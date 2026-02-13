import api from "../utils/api";

export async function getLayout(pageId, options = {}) {
  const safePageId = encodeURIComponent(String(pageId || "dashboard"));
  const params = {};
  if (options.role) {
    params.role = options.role;
  }
  const response = await api.get(`/api/layouts/${safePageId}`, { params });
  return response.data;
}

export async function updateLayout(pageId, payload) {
  const safePageId = encodeURIComponent(String(pageId || "dashboard"));
  const response = await api.put(`/api/layouts/${safePageId}`, payload);
  return response.data;
}
