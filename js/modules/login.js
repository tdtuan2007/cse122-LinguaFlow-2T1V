import { api } from "../api.js";
import { getCurrentUser, setCurrentUser, showToast } from "../main.js";
import { initTheme, toggleTheme } from "./layout.js";

const ROLE_REDIRECT = {
  student: "student-dashboard.html",
  teacher: "teacher-dashboard.html",
  admin: "admin-dashboard.html",
};

const ROLE_NAMES = {
  student: "Sinh viên",
  teacher: "Giảng viên",
  admin: "Quản trị viên",
};

const REMEMBER_EMAIL_KEY = "linguaflow_remember_email";

const SUN_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

// Initialize Theme Toggle
const initialTheme = initTheme();
const themeToggleBtn = document.getElementById("auth-theme-toggle");
if (themeToggleBtn) {
  themeToggleBtn.innerHTML = initialTheme === "dark" ? SUN_ICON : MOON_ICON;
  themeToggleBtn.addEventListener("click", () => {
    const next = toggleTheme();
    themeToggleBtn.innerHTML = next === "dark" ? SUN_ICON : MOON_ICON;
  });
}

// DOM Elements
const form = document.getElementById("login-form");
const emailInput = document.getElementById("login-email");
const passwordInput = document.getElementById("login-password");
const rememberCheckbox = document.getElementById("login-remember");
const submitBtn = document.getElementById("btn-login-submit");
const alertBox = document.getElementById("login-alert");
const errEmail = document.getElementById("err-login-email");
const errPassword = document.getElementById("err-login-password");
const togglePassBtn = document.getElementById("toggle-password-btn");

// Pre-fill remembered email or show active session hint
const savedEmail = localStorage.getItem(REMEMBER_EMAIL_KEY);
if (savedEmail && emailInput) {
  emailInput.value = savedEmail;
}

const activeSession = getCurrentUser();
if (activeSession && ROLE_REDIRECT[activeSession.role]) {
  showAlert(
    "info",
    `Bạn đang đăng nhập với tài khoản <strong>${escapeHtml(activeSession.name)}</strong> (${ROLE_NAMES[activeSession.role] || activeSession.role}).
     <a href="${ROLE_REDIRECT[activeSession.role]}" style="font-weight:700;text-decoration:underline;margin-left:6px;">Vào trang làm việc →</a>`
  );
}

// Show / Hide Password
if (togglePassBtn && passwordInput) {
  togglePassBtn.addEventListener("click", () => {
    const isHidden = passwordInput.type === "password";
    passwordInput.type = isHidden ? "text" : "password";
    togglePassBtn.textContent = isHidden ? "Ẩn" : "Hiện";
  });
}

// Clear field errors on input
emailInput?.addEventListener("input", () => clearFieldError(emailInput, errEmail));
passwordInput?.addEventListener("input", () => clearFieldError(passwordInput, errPassword));

// Quick Demo Login buttons
document.querySelectorAll("[data-demo-email]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const demoEmail = btn.getAttribute("data-demo-email");
    emailInput.value = demoEmail;
    passwordInput.value = "123456";
    clearFieldError(emailInput, errEmail);
    clearFieldError(passwordInput, errPassword);
    hideAlert();
    form.requestSubmit();
  });
});

// Form Submit
form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  let isValid = true;
  if (!email) {
    setFieldError(emailInput, errEmail, "Vui lòng nhập email tài khoản.");
    isValid = false;
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setFieldError(emailInput, errEmail, "Định dạng email không hợp lệ.");
    isValid = false;
  }

  if (!password) {
    setFieldError(passwordInput, errPassword, "Vui lòng nhập mật khẩu.");
    isValid = false;
  } else if (password.length < 6) {
    setFieldError(passwordInput, errPassword, "Mật khẩu phải có tối thiểu 6 ký tự.");
    isValid = false;
  }

  if (!isValid) return;

  await authenticateUser(email, password);
});

async function authenticateUser(email, password) {
  setLoading(true);
  try {
    const users = await api.getAll("users");
    const matched = users.find(
      (u) => String(u.email).toLowerCase() === email.toLowerCase()
    );

    if (!matched) {
      setFieldError(emailInput, errEmail, "Không tìm thấy tài khoản với email này.");
      showAlert("danger", "Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.");
      setLoading(false);
      return;
    }

    if (matched.status === "disabled") {
      setFieldError(emailInput, errEmail, "Tài khoản này đang ở trạng thái bị vô hiệu hóa (disabled).");
      showAlert(
        "danger",
        `<strong>Tài khoản đã bị khóa!</strong> Tài khoản <code>${escapeHtml(matched.email)}</code> hiện bị vô hiệu hóa bởi Quản trị viên. Vui lòng liên hệ hỗ trợ để mở khóa.`
      );
      showToast("Tài khoản đã bị khóa, không thể đăng nhập.", "error");
      setLoading(false);
      return;
    }

    if (String(matched.password) !== String(password)) {
      setFieldError(passwordInput, errPassword, "Mật khẩu không chính xác.");
      showAlert("danger", "Mật khẩu chưa đúng. Bạn có thể bấm <strong>Quên mật khẩu?</strong> để khôi phục.");
      setLoading(false);
      return;
    }

    // Save remembered email
    if (rememberCheckbox?.checked) {
      localStorage.setItem(REMEMBER_EMAIL_KEY, matched.email);
    } else {
      localStorage.removeItem(REMEMBER_EMAIL_KEY);
    }

    // Store session (excluding raw password for safety)
    const sessionData = { ...matched };
    delete sessionData.password;
    setCurrentUser(sessionData);

    const targetPage = ROLE_REDIRECT[matched.role] || "student-dashboard.html";
    showToast(`Đăng nhập thành công! Chào mừng ${matched.name}.`, "success");

    setTimeout(() => {
      window.location.href = targetPage;
    }, 450);
  } catch {
    showAlert(
      "danger",
      `Không thể kết nối tới hệ thống dữ liệu. Vui lòng kiểm tra mạng hoặc thử lại.
       <div style="margin-top:8px;">
         <button type="button" class="btn btn-danger btn-sm" id="login-retry-btn">Thử lại</button>
       </div>`
    );
    const retryBtn = document.getElementById("login-retry-btn");
    retryBtn?.addEventListener("click", () => authenticateUser(email, password));
    setLoading(false);
  }
}

function setLoading(isLoading) {
  if (!submitBtn) return;
  submitBtn.disabled = isLoading;
  submitBtn.textContent = isLoading ? "Đang xác thực..." : "Đăng nhập vào LinguaFlow";
}

function setFieldError(inputEl, errEl, message) {
  inputEl?.classList.add("is-invalid");
  if (errEl) {
    errEl.textContent = message;
    errEl.classList.remove("hidden");
  }
}

function clearFieldError(inputEl, errEl) {
  inputEl?.classList.remove("is-invalid");
  if (errEl) {
    errEl.textContent = "";
    errEl.classList.add("hidden");
  }
}

function showAlert(type, htmlContent) {
  if (!alertBox) return;
  alertBox.className = `alert alert-${type}`;
  alertBox.innerHTML = `<div>${htmlContent}</div>`;
}

function hideAlert() {
  if (!alertBox) return;
  alertBox.className = "hidden";
  alertBox.innerHTML = "";
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
