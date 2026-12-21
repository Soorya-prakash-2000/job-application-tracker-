// API client wrapper with automatic JWT header & 401 handling
const TOKEN_KEY = 'jobtracker_token';
const USER_KEY = 'jobtracker_user';

const api = {
  getToken() {
    return localStorage.getItem(TOKEN_KEY);
  },

  setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },

  getSavedUser() {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  async request(path, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    };

    const token = this.getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`/api${path}`, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 401 && typeof window.onAuthExpired === 'function') {
        window.onAuthExpired();
      }
      const error = new Error(data.message || 'Request failed');
      error.status = response.status;
      throw error;
    }

    return data;
  },

  register(payload) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  me() {
    return this.request('/auth/me');
  },

  getStats() {
    return this.request('/applications/stats');
  },

  getApplications({ search = '', status = 'All', sort = 'newest' } = {}) {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status && status !== 'All') params.set('status', status);
    if (sort) params.set('sort', sort);
    const query = params.toString();
    return this.request(`/applications${query ? `?${query}` : ''}`);
  },

  createApplication(payload) {
    return this.request('/applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateApplication(id, payload) {
    return this.request(`/applications/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteApplication(id) {
    return this.request(`/applications/${id}`, {
      method: 'DELETE',
    });
  },

  async uploadResume(id, file) {
    const headers = {
      'Content-Type': file.type || 'application/octet-stream',
      'X-Resume-Filename': encodeURIComponent(file.name),
    };
    const token = this.getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`/api/applications/${id}/resume`, {
      method: 'POST',
      headers,
      body: file,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && typeof window.onAuthExpired === 'function') {
        window.onAuthExpired();
      }
      const fallbackMsg =
        response.status === 404
          ? 'Upload endpoint not found (HTTP 404). Please restart the server (npm start).'
          : `Resume upload failed (HTTP ${response.status}).`;
      const error = new Error(data.message || fallbackMsg);
      error.status = response.status;
      throw error;
    }
    return data;
  },

  async downloadResume(id, fallbackFilename = 'resume') {
    const headers = {};
    const token = this.getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(`/api/applications/${id}/resume`, {
      method: 'GET',
      headers,
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401 && typeof window.onAuthExpired === 'function') {
        window.onAuthExpired();
      }
      const error = new Error(data.message || `Failed to download resume (HTTP ${response.status}).`);
      error.status = response.status;
      throw error;
    }

    const blob = await response.blob();
    let filename = fallbackFilename;
    const disposition = response.headers.get('Content-Disposition') || '';
    const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
    const asciiMatch = disposition.match(/filename="([^"]+)"/i);
    if (utf8Match) {
      try {
        filename = decodeURIComponent(utf8Match[1]);
      } catch {
        filename = fallbackFilename;
      }
    } else if (asciiMatch) {
      filename = asciiMatch[1];
    }

    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  },

  deleteResume(id) {
    return this.request(`/applications/${id}/resume`, {
      method: 'DELETE',
    });
  },
};

window.api = api;
