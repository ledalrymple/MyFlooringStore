import api, { formatApiError } from "../utils/api";

export const getSetting = async (key) => {
  try {
    const res = await api.get(`/api/admin/settings/${key}`);
    return res.data;
  } catch (err) {
    throw formatApiError(err);
  }
};

export const saveSetting = async (key, data) => {
  try {
    const res = await api.put(`/api/admin/settings/${key}`, { data });
    return res.data;
  } catch (err) {
    throw formatApiError(err);
  }
};

export default {
  getSetting,
  saveSetting,
};
