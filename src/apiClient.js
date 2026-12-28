import { normalizeAdminOrderPage } from './adminOrders.js';

export const API_BASE = `${(import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '')}/`;

function readToken(key) {
  try {
    const stored = JSON.parse(window.localStorage.getItem(key) || 'null');
    return stored?.accessToken || '';
  } catch (error) {
    console.error(`Unable to read ${key} authentication state.`, error);
    return '';
  }
}

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const method = (options.method || 'GET').toUpperCase();
  const requestPath = path.split('?')[0];
  const adminRequest = (requestPath === 'orders' && method === 'GET')
    || (/^orders\/\d+$/.test(requestPath) && method === 'GET')
    || (/^orders\/\d+\/status$/.test(requestPath) && method === 'PUT');
  const token = readToken(adminRequest ? 'bk_admin' : 'bk_signup');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message = data?.detail || data?.title || data?.error || data?.message;
    throw new Error(message || `Request failed (${response.status})`);
  }
  return data;
}

function sendJson(path, payload, method = 'POST') {
  return request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function signUpCustomer(payload) {
  return sendJson('customer-signup', payload);
}

export function adminLogin(payload) {
  return sendJson('admin/login', payload);
}

export function createOrderRequest(payload) {
  return sendJson('orders', payload);
}

export function loadMyOrders(signal) {
  return request('orders/mine', { signal });
}

export async function loadAdminOrders({ page, pageSize, search, status }, signal) {
  const parameters = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (search.trim()) parameters.set('search', search.trim());
  if (status) parameters.set('status', status);
  const response = await request(`orders?${parameters}`, { signal });
  return normalizeAdminOrderPage(response, { page, pageSize, search, status });
}

export function loadAdminOrder(orderId, signal) {
  return request(`orders/${encodeURIComponent(orderId)}`, { signal });
}

export function updateOrderStatus(orderId, status) {
  return sendJson(`orders/${encodeURIComponent(orderId)}/status`, status, 'PUT');
}

export async function loadCatalog(signal) {
  const productRows = await request('products', { signal });
  return {
    products: productRows,
  };
}
