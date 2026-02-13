import api from '../utils/api';

export async function fetchOwnerSettings() {
  const res = await api.get('/api/owner/settings');
  return res.data;
}

export async function updateOwnerSettings(payload) {
  const res = await api.put('/api/owner/settings', payload);
  return res.data;
}

export async function fetchStaffUsers() {
  const res = await api.get('/api/owner/users');
  return res.data;
}

export async function updateStaffUserRoles(userId, roles) {
  const encodedId = encodeURIComponent(userId);
  const res = await api.patch(`/api/owner/users/${encodedId}/roles`, { roles });
  return res.data;
}

export { updateStaffUserRoles as updateUserRoles };

