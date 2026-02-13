import api, { formatApiError } from "../utils/api";

const handleError = (error) => {
  throw formatApiError(error);
};

export const fetchLoads = async () => {
  try {
    const response = await api.get("/api/lots");
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const fetchLoadDetail = async (id) => {
  try {
    const response = await api.get(`/api/lots/${id}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const createLoad = async (payload) => {
  try {
    const response = await api.post("/api/lots", payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const updateLoad = async (id, payload) => {
  try {
    const response = await api.put(`/api/lots/${id}`, payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const deleteLoad = async (id) => {
  try {
    const response = await api.delete(`/api/lots/${id}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const addVariant = async (loadId, payload) => {
  try {
    const response = await api.post(`/api/lots/${loadId}/variants`, payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const updateVariant = async (loadId, variantId, payload) => {
  try {
    const response = await api.put(
      `/api/lots/${loadId}/variants/${variantId}`,
      payload
    );
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const linkVariantInventory = async (loadId, variantId, payload) => {
  try {
    const response = await api.put(
      `/api/lots/${loadId}/variants/${variantId}/inventory-link`,
      payload
    );
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const receiveToInventory = async (loadId, payload) => {
  try {
    const response = await api.post(`/api/lots/${loadId}/receive`, payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const addSale = async (loadId, payload) => {
  try {
    const response = await api.post(`/api/lots/${loadId}/sales`, payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const updateSale = async (loadId, saleId, payload) => {
  try {
    const response = await api.put(`/api/lots/${loadId}/sales/${saleId}`, payload);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const deleteSale = async (loadId, saleId) => {
  try {
    const response = await api.delete(`/api/lots/${loadId}/sales/${saleId}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const deleteVariant = async (loadId, variantId) => {
  try {
    const response = await api.delete(`/api/lots/${loadId}/variants/${variantId}`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export const fetchMetrics = async (loadId) => {
  try {
    const response = await api.get(`/api/lots/${loadId}/metrics`);
    return response.data;
  } catch (error) {
    handleError(error);
  }
};

export default {
  fetchLoads,
  fetchLoadDetail,
  createLoad,
  updateLoad,
  deleteLoad,
  addVariant,
  updateVariant,
  linkVariantInventory,
  receiveToInventory,
  addSale,
  updateSale,
  deleteSale,
  deleteVariant,
  fetchMetrics,
};
