import api from '../utils/api';

export async function fetchAdminStats() {
  const res = await api.get('/api/admin/stats');
  return res.data;
}

export async function fetchOrderAnalytics() {
  const res = await api.get('/api/stats/orders');
  return res.data;
}

export async function fetchQuoteAnalytics() {
  const res = await api.get('/api/stats/quotes');
  return res.data;
}

export async function fetchInventoryAnalytics() {
  const res = await api.get('/api/stats/inventory');
  return res.data;
}
