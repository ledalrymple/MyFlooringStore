import api, { formatApiError } from "../utils/api";

const handleError = (error) => {
  throw formatApiError(error);
};

export const fetchInventoryItems = async (params = {}) => {
  try {
    const response = await api.get("/api/inventory", { params });
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const createInventoryItem = async (payload) => {
  try {
    const response = await api.post("/api/inventory", payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const updateInventoryItem = async (id, payload) => {
  try {
    const response = await api.put(`/api/inventory/${id}`, payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const adjustInventoryQuantity = async (id, delta) => {
  try {
    const response = await api.patch(`/api/inventory/${id}/adjust`, { delta });
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const archiveInventoryItem = async (id) => {
  try {
    const response = await api.patch(`/api/inventory/${id}/archive`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const deleteInventoryItem = async (id) => {
  try {
    const response = await api.delete(`/api/inventory/${id}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export default {
  fetchInventoryItems,
  createInventoryItem,
  updateInventoryItem,
  adjustInventoryQuantity,
  archiveInventoryItem,
  deleteInventoryItem,
};
