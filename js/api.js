// ============================================================
//  کلاینت API — ارتباط با بک‌اند Go (همان دامنه‌ای که سایت از آن سرو می‌شود)
// ============================================================
const API = (() => {
  const BASE = ""; // سرور Go همین فایل‌های استاتیک را هم سرو می‌کند، پس آدرس نسبی کافی است
  const TOKEN_KEY = "ks_token";
  const USER_KEY = "ks_user";

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }
  function getUser() {
    try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); }
    catch { return null; }
  }
  function setSession(token, user) {
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }
  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function request(path, { method = "GET", body, headers = {}, isForm = false } = {}) {
    const h = { ...headers };
    const token = getToken();
    if (token) h["Authorization"] = `Bearer ${token}`;
    if (!isForm && body !== undefined) h["Content-Type"] = "application/json; charset=utf-8";

    const res = await fetch(BASE + path, {
      method,
      headers: h,
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });

    let data = null;
    const text = await res.text();
    if (text) {
      try { data = JSON.parse(text); } catch { data = { raw: text }; }
    }
    if (!res.ok) {
      const err = new Error((data && data.error) || `خطای سرور (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  return {
    getToken, getUser, setSession, clearSession,
    isLoggedIn: () => !!getToken(),

    // ---------- احراز هویت ----------
    register: (payload) => request("/api/auth/register", { method: "POST", body: payload }),
    login: (payload) => request("/api/auth/login", { method: "POST", body: payload }),
    logout: () => request("/api/auth/logout", { method: "POST" }),
    me: () => request("/api/auth/me"),

    // ---------- عمومی ----------
    listCars: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null));
      return request(`/api/cars?${qs.toString()}`);
    },
    getCar: (id) => request(`/api/cars/${id}`),
    listStories: (province = "") => request(`/api/stories${province ? `?province=${province}` : ""}`),
    listShowrooms: (province = "") => request(`/api/showrooms${province ? `?province=${province}` : ""}`),
    getShowroom: (id) => request(`/api/showrooms/${id}`),
    createLead: (payload) => request("/api/leads", { method: "POST", body: payload }),

    // ---------- پنل نمایشگاه‌دار ----------
    createShowroom: (payload) => request("/api/showrooms", { method: "POST", body: payload }),
    updateMyShowroom: (payload) => request("/api/showrooms/me", { method: "PATCH", body: payload }),
    myCars: () => request("/api/showrooms/me/cars"),
    createCar: (payload) => request("/api/showrooms/me/cars", { method: "POST", body: payload }),
    updateCar: (id, payload) => request(`/api/showrooms/me/cars/${id}`, { method: "PUT", body: payload }),
    deleteCar: (id) => request(`/api/showrooms/me/cars/${id}`, { method: "DELETE" }),
    uploadCarImages: (id, fileList) => {
      const form = new FormData();
      [...fileList].forEach((f) => form.append("images", f));
      return request(`/api/showrooms/me/cars/${id}/images`, { method: "POST", body: form, isForm: true });
    },
    deleteCarImage: (id, path) => request(`/api/showrooms/me/cars/${id}/images?path=${encodeURIComponent(path)}`, { method: "DELETE" }),

    // ---------- پنل مدیریت ----------
    adminOverview: () => request("/api/admin/overview"),
    adminListShowrooms: (approved) => request(`/api/admin/showrooms${approved !== undefined ? `?approved=${approved ? 1 : 0}` : ""}`),
    adminSetShowroomApproval: (id, approved) => request(`/api/admin/showrooms/${id}`, { method: "PATCH", body: { approved } }),
    adminListLeads: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
      return request(`/api/admin/leads?${qs.toString()}`);
    },
    adminUpdateLead: (id, status) => request(`/api/admin/leads/${id}`, { method: "PATCH", body: { status } }),
  };
})();
