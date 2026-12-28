const USER_STORAGE_KEY = "linguaflow_user";

export function getCurrentUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCurrentUser(u) {
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(u));
}

export function logout(redirectUrl = "login.html") {
  localStorage.removeItem(USER_STORAGE_KEY);
  window.location.href = redirectUrl;
}

export function requireRole(allowedRoles = []) {
  const user = getCurrentUser();
  if (!user) {
    window.location.href = "login.html";
    return null;
  }

  const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  if (roles.length > 0 && !roles.includes(user.role)) {
    window.location.href = "403.html";
    return null;
  }

  return user;
}

export function renderLoading(el) {
  if (!el) return;
  el.innerHTML = `<div class="lf-state lf-loading" style="padding:24px;text-align:center;color:#64748b;">Đang tải dữ liệu...</div>`;
}

export function renderEmpty(el, msg = "Chưa có dữ liệu.") {
  if (!el) return;
  el.innerHTML = `<div class="lf-state lf-empty" style="padding:24px;text-align:center;color:#64748b;">${msg}</div>`;
}

export function renderError(el, onRetry) {
  if (!el) return;
  el.innerHTML = `
    <div class="lf-state lf-error" style="padding:24px;text-align:center;color:#dc2626;">
      <p style="margin:0 0 12px;">Không thể tải dữ liệu. Vui lòng thử lại.</p>
      ${
        typeof onRetry === "function"
          ? '<button type="button" class="lf-retry-btn" style="padding:8px 16px;border:none;border-radius:6px;background:#dc2626;color:#fff;cursor:pointer;">Thử lại</button>'
          : ""
      }
    </div>
  `;

  if (typeof onRetry === "function") {
    const btn = el.querySelector(".lf-retry-btn");
    if (btn) btn.addEventListener("click", onRetry);
  }
}

export function showToast(msg, type = "success") {
  const background = type === "error" ? "#dc2626" : "#16a34a";
  const toast = document.createElement("div");
  toast.textContent = msg;
  Object.assign(toast.style, {
    position: "fixed",
    bottom: "20px",
    right: "20px",
    padding: "12px 18px",
    borderRadius: "8px",
    backgroundColor: background,
    color: "#ffffff",
    fontSize: "14px",
    fontWeight: "600",
    boxShadow: "0 8px 20px rgba(0, 0, 0, 0.18)",
    zIndex: "9999",
    transition: "opacity 0.25s ease",
  });

  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 250);
  }, 2800);
}
