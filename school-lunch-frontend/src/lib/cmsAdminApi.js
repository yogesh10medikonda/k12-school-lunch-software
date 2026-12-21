import { API_BASE } from './cmsApi';

function getToken() {
  if (typeof window === 'undefined') return '';
  return (
    localStorage.getItem('token') ||
    localStorage.getItem('authToken') ||
    ''
  );
}

async function adminRequest(path, options = {}) {
  const token = getToken();
  const res = await fetch(`${API_BASE}/cms/admin${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
    cache: 'no-store',
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('nk:auth-expired'));
    }
    throw new Error(json.message || `Request failed (${res.status})`);
  }
  return json.data;
}

export const cmsAdminApi = {
  getPages: () => adminRequest('/pages'),
  savePage: (slug, payload) =>
    adminRequest(`/pages/${slug}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  list: (resource) => adminRequest(`/${resource}`),
  create: (resource, payload) =>
    adminRequest(`/${resource}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (resource, id, payload) =>
    adminRequest(`/${resource}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (resource, id) =>
    adminRequest(`/${resource}/${id}`, {
      method: 'DELETE',
    }),
};
