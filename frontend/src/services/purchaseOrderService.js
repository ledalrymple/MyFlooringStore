import api, { formatApiError } from "../utils/api";

const handleError = (error) => {
  throw formatApiError(error);
};

export async function fetchPurchaseOrders() {
  try {
    const res = await api.get("/api/purchase-orders");
    return res.data;
  } catch (error) {
    handleError(error);
  }
}

export async function createPurchaseOrder(payload) {
  try {
    const res = await api.post("/api/purchase-orders", payload);
    return res.data;
  } catch (error) {
    handleError(error);
  }
}

export async function fetchPurchaseOrderById(id) {
  try {
    const encodedId = encodeURIComponent(id);
    const res = await api.get(`/api/purchase-orders/${encodedId}`);
    return res.data;
  } catch (error) {
    handleError(error);
  }
}

export async function updatePurchaseOrder(id, payload) {
  try {
    const encodedId = encodeURIComponent(id);
    const res = await api.put(`/api/purchase-orders/${encodedId}`, payload);
    return res.data;
  } catch (error) {
    handleError(error);
  }
}

export async function deletePurchaseOrder(id) {
  try {
    const encodedId = encodeURIComponent(id);
    const res = await api.delete(`/api/purchase-orders/${encodedId}`);
    return res.data;
  } catch (error) {
    handleError(error);
  }
}
