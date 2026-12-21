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
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    };

    const token = this.getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
      response = await fetch(`/api${path}`, {
        ...options,
        headers,
      });
    } catch {
      const error = new Error(
        'Cannot reach the server. Please make sure "npm start" is running on http://localhost:5000 and refresh the page.'
      );
      error.status = 0;
      throw error;
    }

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

    let response;
    try {
      response = await fetch(`/api/applications/${id}/resume`, {
        method: 'POST',
        headers,
        body: file,
      });
    } catch {
      const error = new Error(
        'Cannot reach the server. Please make sure "npm start" is running on http://localhost:5000.'
      );
      error.status = 0;
      throw error;
    }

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

  async fetchResumeBlob(id, fallbackFilename = 'resume', { inline = false } = {}) {
    const headers = {};
    const token = this.getToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const query = inline ? '?inline=1' : '';
    let response;
    try {
      response = await fetch(`/api/applications/${id}/resume${query}`, {
        method: 'GET',
        headers,
      });
    } catch {
      const error = new Error(
        'Cannot reach the server. Please make sure "npm start" is running on http://localhost:5000.'
      );
      error.status = 0;
      throw error;
    }

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      if (response.status === 401 && typeof window.onAuthExpired === 'function') {
        window.onAuthExpired();
      }
      const error = new Error(data.message || `Failed to load resume (HTTP ${response.status}).`);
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

    const contentType = response.headers.get('Content-Type') || blob.type || 'application/octet-stream';
    return { blob, filename, contentType };
  },

  async downloadResume(id, fallbackFilename = 'resume') {
    const { blob, filename } = await this.fetchResumeBlob(id, fallbackFilename, { inline: false });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  },

  async openResumePreview(id, fallbackFilename = 'resume') {
    const { blob, filename, contentType } = await this.fetchResumeBlob(id, fallbackFilename, { inline: true });
    const objectUrl = URL.createObjectURL(blob);
    const isPdf = contentType.includes('pdf') || filename.toLowerCase().endsWith('.pdf');
    return { objectUrl, filename, contentType, isPdf };
  },

  deleteResume(id) {
    return this.request(`/applications/${id}/resume`, {
      method: 'DELETE',
    });
  },
};

window.api = api;
