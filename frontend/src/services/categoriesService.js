import api from "../utils/api";

export async function listCategories() {
  const res = await api.get("/api/categories");
  return res.data;
}

export async function createCategory(payload) {
  const res = await api.post("/api/categories", payload);
  return res.data;
}

export async function updateCategory(id, payload) {
  const encodedId = encodeURIComponent(id);
  const res = await api.patch(`/api/categories/${encodedId}`, payload);
  return res.data;
}

export async function removeCategory(id) {
  const encodedId = encodeURIComponent(id);
  const res = await api.delete(`/api/categories/${encodedId}`);
  return res.data;
}
