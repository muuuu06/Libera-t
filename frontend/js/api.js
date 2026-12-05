const API_BASE_URL = "/api";

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Error HTTP ${response.status}`);
  }
  return data;
}

export const api = {
  register(username, password) {
    return apiRequest("/registro", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },
  login(username, password) {
    return apiRequest("/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
  },
  getConfessions(filters = {}) {
    const params = new URLSearchParams();
    if (filters.tema) params.set("tema", filters.tema);
    if (filters.categoria) params.set("categoria", filters.categoria);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return apiRequest(`/confessions${qs}`);
  },
  createConfession(payload) {
    return apiRequest("/confessions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  getComments(confessionId) {
    return apiRequest(`/confessions/${confessionId}/comments`);
  },
  createComment(confessionId, payload) {
    return apiRequest(`/confessions/${confessionId}/comments`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};