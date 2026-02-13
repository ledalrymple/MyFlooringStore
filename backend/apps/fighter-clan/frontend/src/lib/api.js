async function parseJson(res) {
  try {
    return await res.json();
  } catch (err) {
    return null;
  }
}

export async function apiFetch(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    ...options,
  });
  if (!res.ok) {
    const data = await parseJson(res);
    const message = data?.message || data?.error || `Request failed (${res.status})`;
    const error = new Error(message);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return parseJson(res);
}

export function apiGet(path) {
  return apiFetch(path, { method: 'GET' });
}

export function apiPost(path, body) {
  return apiFetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

export function apiPut(path, body) {
  return apiFetch(path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

export function apiPatch(path, body) {
  return apiFetch(path, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
}

export function apiDelete(path) {
  return apiFetch(path, { method: 'DELETE' });
}

export async function fetchMe() {
  try {
    const data = await apiGet('/api/auth/me');
    return data?.user || null;
  } catch (err) {
    return null;
  }
}
