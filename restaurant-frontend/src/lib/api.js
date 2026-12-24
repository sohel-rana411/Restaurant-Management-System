// Central API layer: attaches the JWT, refreshes expired access tokens and turns
// Django/DRF errors into readable messages.
export const BASE_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '');
export const MEDIA_URL = import.meta.env.VITE_MEDIA_URL;
const ACCESS_KEY = 'rs_access';
const REFRESH_KEY = 'rs_refresh';

export const getImageUrl = (image) => {
  if (!image) return "/placeholder.png";

  if (image.startsWith("http")) {
    return image;
  }

  return `${MEDIA_URL}${image}`;
};

export const tokenStore = {
  getAccess: () => localStorage.getItem(ACCESS_KEY),
  getRefresh: () => localStorage.getItem(REFRESH_KEY),
  save({ access, refresh }) {
    if (access) localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// DRF can return {error}, {detail}, {field: [...]} or a plain list.
export function errorMessage(data, fallback) {
  if (!data) return fallback;
  if (Array.isArray(data)) return data.join(' ');
  if (data.error) return String(data.error);
  if (data.detail) return String(data.detail);
  const entry = Object.entries(data)[0];
  if (!entry) return fallback;
  const [field, value] = entry;
  const text = Array.isArray(value) ? value.join(' ') : String(value);
  return field === 'non_field_errors' ? text : `${field}: ${text}`;
}

let onSessionExpired = () => { };
export function setSessionExpiredHandler(fn) {
  onSessionExpired = fn;
}

let refreshing = null;
function refreshAccessToken() {
  if (!refreshing) {
    refreshing = fetch(`${BASE_URL}/auth/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: tokenStore.getRefresh() }),
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Session expired');
        const data = await res.json();
        tokenStore.save({ access: data.access });
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

export async function request(path, { method = 'GET', body, auth = true, retry = true } = {}) {
  const headers = {};
  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (auth && tokenStore.getAccess()) headers.Authorization = `Bearer ${tokenStore.getAccess()}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (res.status === 401 && auth && retry && tokenStore.getRefresh()) {
    try {
      await refreshAccessToken();
      return request(path, { method, body, auth, retry: false });
    } catch {
      tokenStore.clear();
      onSessionExpired();
    }
  }

  const text = await res.text();
  const isJson = (res.headers.get('content-type') || '').includes('application/json');

  if (!res.ok) {
    const fallback =
      res.status >= 500
        ? `Server error (${res.status}). Check the Django console for details.`
        : `Request failed (${res.status}).`;
    // Django's 500 page is HTML, so it must not be parsed as JSON.
    const data = isJson && text ? JSON.parse(text) : null;
    throw new ApiError(errorMessage(data, fallback), res.status, data);
  }

  if (!text) return null;
  if (!isJson) {
    throw new ApiError('Unexpected response from the server. Check API_PROXY_TARGET in .env.', res.status, null);
  }
  return JSON.parse(text);
}

export const api = {
  // auth
  register: (data) => request('/auth/register/', { method: 'POST', body: data, auth: false }),
  login: (data) => request('/auth/login/', { method: 'POST', body: data, auth: false }),
  me: () => request('/auth/me/'),

  // menu
  categories: () => request('/categories/'),
  createCategory: (data) => request('/categories/', { method: 'POST', body: data }),
  updateCategory: (id, data) => request(`/categories/${id}/`, { method: 'PATCH', body: data }),
  deleteCategory: (id) => request(`/categories/${id}/`, { method: 'DELETE' }),

  foods: () => request('/foods/'),
  food: (id) => request(`/foods/${id}/`),
  createFood: (data) => request('/foods/', { method: 'POST', body: data }),
  updateFood: (id, data) => request(`/foods/${id}/`, { method: 'PATCH', body: data }),
  deleteFood: (id) => request(`/foods/${id}/`, { method: 'DELETE' }),
  uploadFoodImage: (foodId, file) => {
    const form = new FormData();
    form.append('food', foodId);
    form.append('image', file);
    return request('/food-images/', { method: 'POST', body: form });
  },

  // tables
  tables: () => request('/tables/'),
  createTable: (data) => request('/tables/', { method: 'POST', body: data }),
  updateTable: (id, data) => request(`/tables/${id}/`, { method: 'PATCH', body: data }),
  deleteTable: (id) => request(`/tables/${id}/`, { method: 'DELETE' }),

  // cart
  cart: () => request('/cart/'),
  addToCart: (foodId, quantity = 1) =>
    request('/cart/add/', { method: 'POST', body: { food_id: foodId, quantity } }),
  updateCartItem: (itemId, quantity) =>
    request(`/cart/items/${itemId}/`, { method: 'PATCH', body: { quantity } }),
  removeCartItem: (itemId) => request(`/cart/items/${itemId}/remove/`, { method: 'DELETE' }),

  // orders
  placeOrder: (data) => request('/orders/place/', { method: 'POST', body: data }),
  orders: () => request('/orders/'),
  order: (id) => request(`/orders/${id}/`),
  updateOrderStatus: (id, status) =>
    request(`/orders/${id}/status/`, { method: 'PATCH', body: { status } }),
  cancelOrder: (id) => request(`/orders/${id}/cancel/`, { method: 'POST' }),

  // payments
  createPayment: (orderId) =>
    request('/payments/create/', { method: 'POST', body: { order_id: orderId } }),
  bill: (orderId) => request(`/payments/bill/${orderId}/`),
  payments: () => request('/payments/list/'),
  paymentGateway: () => request('/payments/gateway/', { auth: false }),
  counterPayment: (orderId, method) =>
    request('/payments/offline/', { method: 'POST', body: { order_id: orderId, method } }),
  updateMe: (data) => request('/auth/me/', { method: 'PATCH', body: data }),

  // admin
  dashboard: () => request('/dashboard/admin/'),
  users: () => request('/dashboard/users/'),
  createUser: (data) => request('/dashboard/users/', { method: 'POST', body: data }),
  updateUser: (id, data) => request(`/dashboard/users/${id}/`, { method: 'PATCH', body: data }),
  deleteUser: (id) => request(`/dashboard/users/${id}/`, { method: 'DELETE' }),
};

// Django puts the backend host into media URLs (http://127.0.0.1:8000/media/...).
// Keep only the "/media/..." part so the browser loads photos through the dev server.
export function mediaUrl(url) {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const base = (MEDIA_URL || '').replace(/\/+$/, '');
  return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}