import api from '../utils/api';

export async function createMeasurement(payload) {
  const res = await api.post('/api/measurements', payload);
  return res.data;
}

export async function fetchMeasurements(quoteId) {
  const res = await api.get(`/api/measurements/${quoteId}`);
  return res.data;
}

export async function deleteMeasurement(id) {
  const res = await api.delete(`/api/measurements/${id}`);
  return res.data;
}

export async function addRoomToQuote(roomId, inventoryItemId, pricePerUnit) {
  const res = await api.post(`/api/measurements/${roomId}/line-item`, {
    inventoryItemId,
    pricePerUnit,
  });
  return res.data;
}
