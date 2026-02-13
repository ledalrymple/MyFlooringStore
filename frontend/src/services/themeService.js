import api from "../utils/api";

export async function fetchThemeSettings() {
  const res = await api.get("/api/theme");
  return res.data;
}

export async function fetchAdminThemeSettings() {
  const res = await api.get("/api/admin/theme");
  return res.data;
}

export async function updateAdminThemeSettings(payload) {
  const res = await api.put("/api/admin/theme", payload);
  return res.data;
}
