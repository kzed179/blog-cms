const BASE_URL = "/api";

function getToken() {
  return localStorage.getItem("token");
}

async function request(path, { method = "GET", body, auth = false } = {}) {
  const headers = {};
  if (body) headers["Content-Type"] = "application/json";
  if (auth) {
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const data = await res.json();
      detail = data.detail || detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }

  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  register: (payload) => request("/auth/register", { method: "POST", body: payload }),

  login: async (username, password) => {
    const form = new URLSearchParams();
    form.append("username", username);
    form.append("password", password);
    const res = await fetch(`${BASE_URL}/auth/login`, { method: "POST", body: form });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || "Login failed");
    }
    return res.json();
  },

  me: () => request("/auth/me", { auth: true }),

  listPosts: ({ page = 1, pageSize = 10, q = "", tag = "" } = {}) => {
    const params = new URLSearchParams({ page, page_size: pageSize });
    if (q) params.append("q", q);
    if (tag) params.append("tag", tag);
    return request(`/posts?${params.toString()}`);
  },

  getPost: (id) => request(`/posts/${id}`, { auth: true }),
  createPost: (payload) => request("/posts", { method: "POST", body: payload, auth: true }),
  updatePost: (id, payload) => request(`/posts/${id}`, { method: "PUT", body: payload, auth: true }),
  deletePost: (id) => request(`/posts/${id}`, { method: "DELETE", auth: true }),

  listComments: (postId) => request(`/posts/${postId}/comments`),
  createComment: (postId, content) =>
    request(`/posts/${postId}/comments`, { method: "POST", body: { content }, auth: true }),
  deleteComment: (postId, commentId) =>
    request(`/posts/${postId}/comments/${commentId}`, { method: "DELETE", auth: true }),

  likePost: (postId) => request(`/posts/${postId}/like`, { method: "POST", auth: true }),
  unlikePost: (postId) => request(`/posts/${postId}/like`, { method: "DELETE", auth: true }),

  listTags: () => request("/tags"),
};
