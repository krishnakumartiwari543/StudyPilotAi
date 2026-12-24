const AUTH_TOKEN_KEY = 'study_pilot_jwt_token';
const AUTH_USER_KEY = 'study_pilot_user_session';

export const Api = {
  getToken() {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  },
  getHeaders(isMultipart = false) {
    const headers = {};
    const token = this.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (!isMultipart) headers['Content-Type'] = 'application/json';
    return headers;
  },
  async request(endpoint, options = {}) {
    const isMultipart = options.body instanceof FormData;
    const headers = { ...this.getHeaders(isMultipart), ...(options.headers || {}) };
    const res = await fetch(endpoint, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && endpoint !== '/api/auth/login') {
        AuthService.logout();
        window.dispatchEvent(new Event('auth-logout'));
        throw new Error(data.error || 'Session expired. Please sign in again.');
      }
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }
};

export const AuthService = {
  getToken() {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  },
  getUser() {
    return this.getSession();
  },
  getSession() {
    try {
      const raw = localStorage.getItem(AUTH_USER_KEY);
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      return (token && raw) ? JSON.parse(raw) : null;
    } catch { return null; }
  },
  clearSession() {
    this.logout();
  },
  logout() {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
  },
  async login(username, password) {
    try {
      const data = await Api.request('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password })
      });
      if (data.ok && data.token) {
        localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
        return { ok: true, user: data.user, token: data.token };
      }
      return { ok: false, error: data.error || 'Login failed.' };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  },
  async register(name, username, password) {
    try {
      const data = await Api.request('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, username, password })
      });
      if (data.ok && data.token) {
        localStorage.setItem(AUTH_TOKEN_KEY, data.token);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(data.user));
        return { ok: true, user: data.user, token: data.token };
      }
      return { ok: false, error: data.error || 'Registration failed.' };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  },
  async changePassword(currentPassword, newPassword) {
    try {
      const data = await Api.request('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword })
      });
      return data;
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }
};

export function toISODate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetISODate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function formatTime12h(hhmm) {
  if (!hhmm) return '';
  const [hStr, mStr] = hhmm.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${String(h).padStart(2, '0')}:${mStr || '00'} ${ampm}`;
}

const SUBJECT_COLORS = ['#EF4444', '#10B981', '#6366F1', '#8B5CF6', '#06B6D4', '#EC4899', '#F59E0B', '#3B82F6'];
const SUBJECT_ICONS = ['💻', '🗄️', '🌳', '🧠', '⚡', '📘', '🔬', '🛠️'];

export function getSubjectStyle(subjectName) {
  let hash = 0;
  for (let i = 0; i < (subjectName || '').length; i++) {
    hash = (hash << 5) - hash + subjectName.charCodeAt(i);
    hash |= 0;
  }
  const idx = Math.abs(hash) % SUBJECT_COLORS.length;
  return {
    color: SUBJECT_COLORS[idx],
    icon: SUBJECT_ICONS[idx % SUBJECT_ICONS.length]
  };
}
