import api from '../utils/api';

export async function fetchVendors() {
  const res = await api.get('/api/vendors');
  return res.data;
}

export async function createVendor(payload) {
  const res = await api.post('/api/vendors', payload);
  return res.data;
}

export async function updateVendor(id, payload) {
  const encodedId = encodeURIComponent(id);
  const res = await api.put(`/api/vendors/${encodedId}`, payload);
  return res.data;
}

export async function deleteVendor(id) {
  const encodedId = encodeURIComponent(id);
  const res = await api.delete(`/api/vendors/${encodedId}`);
  return res.data;
}
