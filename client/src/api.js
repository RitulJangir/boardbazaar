const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const ASSET_BASE = API_BASE.endsWith('/api') ? API_BASE.slice(0, -4) : '';

export function getAssetUrl(url) {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:') || url.startsWith('blob:')) {
    return url;
  }
  return `${ASSET_BASE}${url}`;
}

export function getToken() {
  return localStorage.getItem('bb_token') || '';
}

export function setToken(token) {
  if (token) localStorage.setItem('bb_token', token);
  else localStorage.removeItem('bb_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth
  register: (payload) => request('/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  googleLogin: (credential) =>
    request('/auth/google', { method: 'POST', body: JSON.stringify({ credential }) }),
  me: () => request('/auth/me'),
  updatePhone: (phone) =>
    request('/auth/phone', { method: 'PATCH', body: JSON.stringify({ phone }) }),

  // Billboards
  getBillboards: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined && v !== false) qs.set(k, String(v));
    });
    return request(`/billboards?${qs.toString()}`);
  },
  getMyBillboards: () => request('/billboards/mine/list'),
  createBillboard: (formData) => request('/billboards', { method: 'POST', body: formData }),
  updateBillboard: (id, payload) =>
    request(`/billboards/${id}`, {
      method: 'PATCH',
      body: payload instanceof FormData ? payload : JSON.stringify(payload)
    }),
  deleteBillboard: (id) => request(`/billboards/${id}`, { method: 'DELETE' }),
  getDemoStatus: () => request('/billboards/admin/demo-status'),
  runDemoAction: (action) =>
    request('/billboards/admin/demo-action', { method: 'POST', body: JSON.stringify({ action }) }),

  // Bookings
  createBooking: (payload) => request('/bookings', { method: 'POST', body: JSON.stringify(payload) }),
  getBuyerBookings: () => request('/bookings/buyer'),
  getSellerBookings: () => request('/bookings/seller'),
  updateBookingStatus: (id, status) =>
    request(`/bookings/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),

  // Favorites
  getFavorites: () => request('/favorites'),
  toggleFavorite: (billboardId) => request(`/favorites/${billboardId}`, { method: 'POST' }),

  // OLX-style Chat & Seller WhatsApp Access
  startChat: (billboard_id) =>
    request('/chat/start', { method: 'POST', body: JSON.stringify({ billboard_id }) }),
  getChats: () => request('/chat'),
  getChatMessages: (id) => request(`/chat/${id}/messages`),
  sendChatMessage: (id, body) =>
    request(`/chat/${id}/messages`, { method: 'POST', body: JSON.stringify({ body }) }),
  setWhatsAppAccess: (id, approved, whatsapp_number = '') =>
    request(`/chat/${id}/whatsapp-access`, {
      method: 'PATCH',
      body: JSON.stringify({ approved, whatsapp_number })
    }),

  // Raw Space Supply (Offer Your Rooftop / Wall / Plot)
  createProperty: (payload) =>
    request('/properties', { method: 'POST', body: JSON.stringify(payload) }),
  getMyProperties: () => request('/properties/mine'),
  trackProperty: (code) => request(`/properties/track/${encodeURIComponent(code)}`),
  updatePropertyStatus: (id, status, status_note = '') =>
    request(`/properties/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, status_note })
    }),
  deleteProperty: (id) => request(`/properties/${id}`, { method: 'DELETE' }),

  // Bulk Campaign Requests (Open EoI)
  getCampaigns: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== '' && v !== null && v !== undefined) qs.set(k, String(v));
    });
    return request(`/campaigns?${qs.toString()}`);
  },
  getMyCampaigns: () => request('/campaigns/mine'),
  createCampaign: (payload) =>
    request('/campaigns', { method: 'POST', body: JSON.stringify(payload) }),
  pitchCampaign: (id, payload) =>
    request(`/campaigns/${id}/pitch`, { method: 'POST', body: JSON.stringify(payload) }),
  updateCampaignStatus: (id, status) =>
    request(`/campaigns/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  deleteCampaign: (id) => request(`/campaigns/${id}`, { method: 'DELETE' })
};

export function formatINR(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN');
}
