import api, { formatApiError } from "../utils/api";

export const listSchedules = async (params = {}) => {
  try {
    const res = await api.get("/api/admin/schedule", { params });
    return res.data;
  } catch (err) {
    throw formatApiError(err);
  }
};

export const createSchedule = async (payload) => {
  try {
    const res = await api.post("/api/admin/schedule", payload);
    return res.data;
  } catch (err) {
    throw formatApiError(err);
  }
};

export const updateSchedule = async (id, payload) => {
  try {
    const res = await api.put(`/api/admin/schedule/${id}`, payload);
    return res.data;
  } catch (err) {
    throw formatApiError(err);
  }
};

export const deleteSchedule = async (id) => {
  try {
    const res = await api.delete(`/api/admin/schedule/${id}`);
    return res.data;
  } catch (err) {
    throw formatApiError(err);
  }
};

export const getCustomerSchedules = async (params = {}) => {
  try {
    const res = await api.get("/api/admin/schedule/customer/me", { params });
    return res.data;
  } catch (err) {
    throw formatApiError(err);
  }
};

export default {
  listSchedules,
  createSchedule,
  updateSchedule,
  deleteSchedule,
  getCustomerSchedules,
};
