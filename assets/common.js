'use strict';
const CFG = window.TICKMC;
const $ = (id) => document.getElementById(id);
document.querySelectorAll('a.discord').forEach((a) => { a.href = CFG.discord; });

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* private mode */ } }
};
class ApiError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code || ''; }
}
async function request(action, { query = {}, body, token, key } = {}) {
  const url = CFG.api + '?' + new URLSearchParams({ a: action, ...query });
  const headers = {};
  if (token) headers['X-Token'] = token;
  if (key) headers['X-API-Key'] = key;
  if (body) headers['Content-Type'] = 'application/json';
  let res;
  try {
    res = await fetch(url, { method: body ? 'POST' : 'GET', headers, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
  } catch (e) {
    throw new ApiError(0, 'Cannot reach the TickMC server. Check your connection and try again.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data.message || (res.status === 429 && 'Too many attempts. Try again later.') || 'The server answered with an error (' + res.status + ').', data.error);
  }
  return res;
}
const api = async (action, options) => (await request(action, options)).json();
function message(el, text, bad) {
  el.textContent = text;
  el.className = 'msg' + (bad ? ' bad' : '');
  el.hidden = !text;
}
