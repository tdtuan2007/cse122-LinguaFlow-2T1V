/* ==========================================================================
   LinguaFlow — Registration Page Module (js/modules/register.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-05
   ========================================================================== */

import { api } from "../api.js";
import { setCurrentUser, showToast } from "../main.js";
import { initTheme, toggleTheme } from "./layout.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const VALID_ROLES = new Set(["student", "teacher"]);
const VALID_LEVELS = new Set(["A1", "A2", "B1", "B2", "C1"]);

const ICON_SUN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const ICON_MOON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

function setFieldState(inputEl, errorEl, message = "") {
  if (!inputEl || !errorEl) return;
  if (message) {
    inputEl.classList.add("is-invalid");
    inputEl.classList.remove("is-valid");
    inputEl.setAttribute("aria-invalid", "true");
    errorEl.textContent = message;
  } else {
    inputEl.classList.remove("is-invalid");
    inputEl.classList.add("is-valid");
    inputEl.removeAttribute("aria-invalid");
    errorEl.textContent = "";
  }
}

function setupThemeToggle() {
  const current = initTheme();
  const btn = document.getElementById("register-theme-toggle");
  if (!btn) return;
  btn.innerHTML = current === "dark" ? ICON_SUN : ICON_MOON;

  btn.addEventListener("click", () => {
    const next = toggleTheme();
    btn.innerHTML = next === "dark" ? ICON_SUN : ICON_MOON;
  });
}

function initRegisterForm() {
  const form = document.getElementById("register-form");
  if (!form) return;

  const nameInput = document.getElementById("reg-name");
  const emailInput = document.getElementById("reg-email");
  const passwordInput = document.getElementById("reg-password");
  const confirmInput = document.getElementById("reg-confirm-password");
  const roleSelect = document.getElementById("reg-role");
  const levelSelect = document.getElementById("reg-level");
  const submitBtn = document.getElementById("reg-submit-btn");

  const errName = document.getElementById("err-name");
  const errEmail = document.getElementById("err-email");
  const errPassword = document.getElementById("err-password");
  const errConfirm = document.getElementById("err-confirm-password");
  const errRole = document.getElementById("err-role");
  const errLevel = document.getElementById("err-level");

  const validateName = () => {
    const val = nameInput.value.trim();
    if (!val) {
      setFieldState(nameInput, errName, "Vui lòng nhập họ và tên.");
      return false;
    }
    if (val.length < 3) {
      setFieldState(nameInput, errName, "Họ và tên phải có ít nhất 3 ký tự.");
      return false;
    }
    setFieldState(nameInput, errName, "");
    return true;
  };

  const validateEmailSyntax = () => {
    const val = emailInput.value.trim();
    if (!val) {
      setFieldState(emailInput, errEmail, "Vui lòng nhập địa chỉ email.");
      return false;
    }
    if (!EMAIL_REGEX.test(val)) {
      setFieldState(emailInput, errEmail, "Định dạng email không hợp lệ (ví dụ: ten@linguaflow.edu.vn).");
      return false;
    }
    setFieldState(emailInput, errEmail, "");
    return true;
  };

  const validatePassword = () => {
    const val = passwordInput.value;
    if (!val) {
      setFieldState(passwordInput, errPassword, "Vui lòng nhập mật khẩu.");
      return false;
    }
    if (val.length < 6) {
      setFieldState(passwordInput, errPassword, "Mật khẩu phải có ít nhất 6 ký tự.");
      return false;
    }
    setFieldState(passwordInput, errPassword, "");
    return true;
  };

  const validateConfirmPassword = () => {
    const val = confirmInput.value;
    if (!val) {
      setFieldState(confirmInput, errConfirm, "Vui lòng xác nhận lại mật khẩu.");
      return false;
    }
    if (val !== passwordInput.value) {
      setFieldState(confirmInput, errConfirm, "Mật khẩu xác nhận không khớp.");
      return false;
    }
    setFieldState(confirmInput, errConfirm, "");
    return true;
  };

  const validateRoleAndLevel = () => {
    let ok = true;
    if (!VALID_ROLES.has(roleSelect.value)) {
      setFieldState(roleSelect, errRole, "Vui lòng chọn vai trò hợp lệ.");
      ok = false;
    } else {
      setFieldState(roleSelect, errRole, "");
    }

    if (!VALID_LEVELS.has(levelSelect.value)) {
      setFieldState(levelSelect, errLevel, "Vui lòng chọn cấp độ CEFR hợp lệ.");
      ok = false;
    } else {
      setFieldState(levelSelect, errLevel, "");
    }
    return ok;
  };

  nameInput.addEventListener("blur", validateName);
  emailInput.addEventListener("blur", validateEmailSyntax);
  passwordInput.addEventListener("blur", validatePassword);
  confirmInput.addEventListener("blur", validateConfirmPassword);
  passwordInput.addEventListener("input", () => {
    if (confirmInput.value) validateConfirmPassword();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const okName = validateName();
    const okEmail = validateEmailSyntax();
    const okPass = validatePassword();
    const okConfirm = validateConfirmPassword();
    const okSelect = validateRoleAndLevel();

    if (!okName || !okEmail || !okPass || !okConfirm || !okSelect) {
      showToast("Vui lòng kiểm tra lại các thông tin báo đỏ.", "error");
      return;
    }

    const name = nameInput.value.trim();
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    const role = roleSelect.value;
    const level = levelSelect.value;

    const originalText = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Đang kiểm tra & tạo tài khoản...";

    try {
      const users = await api.getAll("users");
      const isDuplicate = (Array.isArray(users) ? users : []).some(
        (u) => String(u.email || "").trim().toLowerCase() === email
      );

      if (isDuplicate) {
        setFieldState(emailInput, errEmail, "Email này đã được đăng ký trong hệ thống.");
        showToast("Email đã tồn tại! Vui lòng dùng email khác hoặc đăng nhập.", "error");
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
        emailInput.focus();
        return;
      }

      const newUser = await api.create("users", {
        name,
        email,
        password,
        role,
        level,
        streak: 0,
        learnedCount: 0,
        status: "active",
      });

      setCurrentUser(newUser);
      showToast("Đăng ký thành công!", "success");

      const targetUrl =
        role === "teacher" ? "teacher-dashboard.html" : "student-dashboard.html";
      setTimeout(() => {
        window.location.href = targetUrl;
      }, 900);
    } catch (err) {
      console.error("Registration failed:", err);
      showToast("Không thể đăng ký lúc này. Vui lòng thử lại.", "error");
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  });
}

setupThemeToggle();
initRegisterForm();
