export const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'https://k12-school-lunch-software.onrender.com/api'
).replace(/\/$/, '');

export async function cmsGet(path) {
  const res = await fetch(`${API_BASE}/cms/public${path}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data ?? null;
}

export async function cmsPost(path, payload) {
  const res = await fetch(`${API_BASE}/cms/public${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.message || 'Request failed. Please try again.');
  }
  return json;
}
