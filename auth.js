(() => {
  "use strict";

  const USERS_KEY = "cipher_users_v1";
  const SESSION_KEY = "cipher_session_v1";

  function safeJsonParse(raw, fallback) {
    try {
      const v = JSON.parse(raw);
      return v ?? fallback;
    } catch {
      return fallback;
    }
  }

  function getUsers() {
    const raw = localStorage.getItem(USERS_KEY);
    const users = safeJsonParse(raw, []);
    return Array.isArray(users) ? users : [];
  }

  function setUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function getSession() {
    const raw = localStorage.getItem(SESSION_KEY);
    const s = safeJsonParse(raw, null);
    if (!s || typeof s !== "object") return null;
    if (typeof s.email !== "string") return null;
    return { email: s.email };
  }

  function setSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function clearSession() {
    localStorage.removeItem(SESSION_KEY);
  }

  function normalizeEmail(email) {
    return String(email || "").trim().toLowerCase();
  }

  function getCurrentUser() {
    const session = getSession();
    if (!session) return null;
    const users = getUsers();
    const u = users.find((x) => normalizeEmail(x?.email) === normalizeEmail(session.email));
    if (!u) return null;
    return { name: String(u.name || ""), email: normalizeEmail(u.email) };
  }

  function getToken() {
    return "";
  }

  function signup({ name, email, password }) {
    const cleanName = String(name || "").trim();
    const cleanEmail = normalizeEmail(email);
    const cleanPassword = String(password || "");
    if (!cleanName) return { ok: false, error: "Name is required." };
    if (!cleanEmail || !cleanEmail.includes("@")) return { ok: false, error: "Enter a valid email." };
    if (cleanPassword.length < 6) return { ok: false, error: "Password must be at least 6 characters." };

    const users = getUsers();
    const exists = users.some((u) => normalizeEmail(u?.email) === cleanEmail);
    if (exists) return { ok: false, error: "That email is already registered. Please log in." };

    users.push({ name: cleanName, email: cleanEmail, password: cleanPassword, createdAt: new Date().toISOString() });
    setUsers(users);
    setSession({ email: cleanEmail });
    return { ok: true };
  }

  function login({ email, password }) {
    const cleanEmail = normalizeEmail(email);
    const cleanPassword = String(password || "");
    if (!cleanEmail || !cleanEmail.includes("@")) return { ok: false, error: "Enter a valid email." };
    if (!cleanPassword) return { ok: false, error: "Password is required." };

    const users = getUsers();
    const user = users.find((u) => normalizeEmail(u?.email) === cleanEmail);
    if (!user || String(user.password || "") !== cleanPassword) return { ok: false, error: "Invalid email or password." };
    setSession({ email: cleanEmail });
    return { ok: true };
  }

  function refreshMe() {
    return getCurrentUser();
  }

  function logout() {
    clearSession();
  }

  function renderHeader(container) {
    if (!container) return;
    const user = getCurrentUser();
    if (!user) {
      container.innerHTML =
        '<a class="btn btn--ghost" href="login.html">Log in</a>' +
        '<a class="btn" href="signup.html">Sign up</a>';
      return;
    }
    const displayName = user.name ? user.name : user.email;
    container.innerHTML =
      `<span class="pill" title="${user.email}">Hi, ${escapeHtml(displayName)}</span>` +
      '<button class="btn btn--ghost" type="button" data-auth="logout">Log out</button>';
    const logoutBtn = container.querySelector('[data-auth="logout"]');
    if (logoutBtn) {
      logoutBtn.addEventListener("click", () => {
        logout();
        renderHeader(container);
      });
    }
  }

  function escapeHtml(s) {
    return String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  window.Auth = {
    getCurrentUser,
    getToken,
    signup,
    login,
    logout,
    requireAuth,
    refreshMe,
    renderHeader,
  };

  function requireAuth({ redirectTo = "login.html", next = "index.html" } = {}) {
    const user = getCurrentUser();
    if (user) return { ok: true, user };
    const nextParam = encodeURIComponent(String(next || "index.html"));
    window.location.replace(`${redirectTo}?next=${nextParam}`);
    return { ok: false };
  }
})();
