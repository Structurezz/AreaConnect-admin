import axios from 'axios';

const BASE = import.meta.env.VITE_API_URL || 'https://areaconnectapi-production.up.railway.app/api';
const api = axios.create({ baseURL: BASE, withCredentials: true });

// Access token (15 min) and refresh token (30 days) live in localStorage.
// The refresh token is sent in the body as well as the cookie: the API is on
// another site, so browsers that block third-party cookies never send it.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('accessToken');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// One refresh at a time: when the token runs out, every request that fails
// waits for the same refresh instead of racing their own.
let refreshing = null;
export function refreshAccessToken() {
  if (!refreshing) {
    refreshing = axios.post(`${BASE}/auth/refresh`, { refreshToken: localStorage.getItem('refreshToken') || undefined }, { withCredentials: true, timeout: 20_000 })
      .then(({ data }) => {
        localStorage.setItem('accessToken', data.data.accessToken);
        return data.data.accessToken;
      })
      .finally(() => { setTimeout(() => { refreshing = null; }, 0); });
  }
  return refreshing;
}

// Only a real "no" from the server ends the session. A network blip or the
// API restarting during a deploy (502/503) just fails that request.
const isRejected = (err) => [401, 403].includes(err?.response?.status);

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (err.response?.status === 401 && original && !original._retry && !/\/auth\/(login|register|refresh|logout)/.test(original.url || '')) {
      original._retry = true;
      try {
        const token = await refreshAccessToken();
        original.headers.Authorization = `Bearer ${token}`;
        return api(original);
      } catch (e) {
        if (isRejected(e)) {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          window.dispatchEvent(new CustomEvent('auth:expired'));
        }
      }
    }
    return Promise.reject(err);
  }
);

export default api;
