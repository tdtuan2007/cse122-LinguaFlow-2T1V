import { api } from "../api.js";
import { showToast } from "../main.js";
import { initTheme, toggleTheme } from "./layout.js";

const SUN_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

// Initialize Theme
const initialTheme = initTheme();
const themeBtn = document.getElementById("fp-theme-toggle");
if (themeBtn) {
  themeBtn.innerHTML = initialTheme === "dark" ? SUN_ICON : MOON_ICON;
  themeBtn.addEventListener("click", () => {
    const next = toggleTheme();
    themeBtn.innerHTML = next === "dark" ? SUN_ICON : MOON_ICON;
  });
}

// State
let targetUser = null;
let generatedOtp = "";

// Elements
const alertBox = document.getElementById("fp-alert");
const step1El = document.getElementById("fp-step-1");
const step2El = document.getElementById("fp-step-2");
const step3El = document.getElementById("fp-step-3");
const pill1 = document.getElementById("step-pill-1");
const pill2 = document.getElementById("step-pill-2");
const pill3 = document.getElementById("step-pill-3");

const emailForm = document.getElementById("fp-email-form");
const emailInput = document.getElementById("fp-email");
const errEmail = document.getElementById("err-fp-email");
const sendBtn = document.getElementById("btn-fp-send");

const resetForm = document.getElementById("fp-reset-form");
const otpInput = document.getElementById("fp-otp");
const newPassInput = document.getElementById("fp-new-pass");
const confirmPassInput = document.getElementById("fp-confirm-pass");
const errOtp = document.getElementById("err-fp-otp");
const errNewPass = document.getElementById("err-fp-new-pass");
const errConfirmPass = document.getElementById("err-fp-confirm-pass");
const resetBtn = document.getElementById("btn-fp-reset");
const backStep1Btn = document.getElementById("btn-fp-back-step1");
const step2Subtitle = document.getElementById("fp-step2-subtitle");
const otpDemoBox = document.getElementById("fp-otp-demo-box");
const successMsg = document.getElementById("fp-success-msg");

// Clear errors on typing
emailInput?.addEventListener("input", () => clearFieldError(emailInput, errEmail));
otpInput?.addEventListener("input", () => clearFieldError(otpInput, errOtp));
newPassInput?.addEventListener("input", () => clearFieldError(newPassInput, errNewPass));
confirmPassInput?.addEventListener("input", () => clearFieldError(confirmPassInput, errConfirmPass));

// Step 1 Submit: Verify email exists & is active
emailForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert();

  const email = emailInput.value.trim();
  if (!email) {
    setFieldError(emailInput, errEmail, "Vui lòng nhập email đã đăng ký.");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setFieldError(emailInput, errEmail, "Định dạng email không hợp lệ.");
    return;
  }

  await lookupAccount(email);
});

async function lookupAccount(email) {
  sendBtn.disabled = true;
  sendBtn.textContent = "Đang kiểm tra tài khoản...";

  try {
    const users = await api.getAll("users");
    const found = users.find(
      (u) => String(u.email).toLowerCase() === email.toLowerCase()
    );

    if (!found) {
      setFieldError(emailInput, errEmail, "Email này chưa tồn tại trong hệ thống LinguaFlow.");
      showAlert("danger", "Không tìm thấy tài khoản nào khớp với email bạn nhập.");
      sendBtn.disabled = false;
      sendBtn.textContent = "Gửi mã xác thực →";
      return;
    }

    if (found.status === "disabled") {
      setFieldError(emailInput, errEmail, "Tài khoản này đang bị khóa (disabled).");
      showAlert(
        "danger",
        `Tài khoản <code>${escapeHtml(found.email)}</code> đang bị vô hiệu hóa bởi Quản trị viên nên không thể tự khôi phục mật khẩu.`
      );
      sendBtn.disabled = false;
      sendBtn.textContent = "Gửi mã xác thực →";
      return;
    }

    targetUser = found;
    generatedOtp = String(Math.floor(100000 + Math.random() * 900000));

    step2Subtitle.textContent = `Tài khoản: ${found.name} (${found.email})`;
    otpDemoBox.innerHTML = `
      <div>
        Mã OTP mô phỏng cho <strong>${escapeHtml(found.email)}</strong> là:
        <strong style="font-size:16px;letter-spacing:0.12em;margin-left:4px;">${generatedOtp}</strong>
        <button type="button" class="btn btn-secondary btn-sm" id="btn-autofill-otp" style="margin-left:10px;min-height:30px;padding:0 10px;">
          Điền nhanh
        </button>
      </div>
    `;
    document.getElementById("btn-autofill-otp")?.addEventListener("click", () => {
      otpInput.value = generatedOtp;
      clearFieldError(otpInput, errOtp);
      newPassInput.focus();
    });

    goToStep(2);
    showToast(`Đã gửi mã OTP mô phỏng: ${generatedOtp}`, "success");
  } catch {
    showAlert(
      "danger",
      `Không thể kết nối tới Mock API. Vui lòng thử lại.
       <div style="margin-top:8px;">
         <button type="button" class="btn btn-danger btn-sm" id="fp-retry-btn">Thử lại</button>
       </div>`
    );
    document.getElementById("fp-retry-btn")?.addEventListener("click", () => lookupAccount(email));
  } finally {
    sendBtn.disabled = false;
    sendBtn.textContent = "Gửi mã xác thực →";
  }
}

// Back to Step 1
backStep1Btn?.addEventListener("click", () => {
  hideAlert();
  resetForm.reset();
  goToStep(1);
});

// Step 2 Submit: Validate OTP & Save New Password
resetForm?.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert();

  const otp = otpInput.value.trim();
  const newPass = newPassInput.value;
  const confirmPass = confirmPassInput.value;

  let isValid = true;
  if (!otp || otp !== generatedOtp) {
    setFieldError(otpInput, errOtp, "Mã OTP không chính xác. Vui lòng nhập đúng 6 chữ số đã cấp.");
    isValid = false;
  }

  if (!newPass) {
    setFieldError(newPassInput, errNewPass, "Vui lòng nhập mật khẩu mới.");
    isValid = false;
  } else if (newPass.length < 6) {
    setFieldError(newPassInput, errNewPass, "Mật khẩu mới phải có tối thiểu 6 ký tự.");
    isValid = false;
  }

  if (!confirmPass) {
    setFieldError(confirmPassInput, errConfirmPass, "Vui lòng xác nhận mật khẩu mới.");
    isValid = false;
  } else if (confirmPass !== newPass) {
    setFieldError(confirmPassInput, errConfirmPass, "Mật khẩu xác nhận không khớp.");
    isValid = false;
  }

  if (!isValid || !targetUser) return;

  resetBtn.disabled = true;
  resetBtn.textContent = "Đang lưu mật khẩu...";

  try {
    await api.update("users", targetUser.id, { password: newPass });
    successMsg.innerHTML = `Mật khẩu mới cho tài khoản <strong>${escapeHtml(targetUser.email)}</strong> đã được cập nhật vào hệ thống. Bạn có thể đăng nhập ngay bây giờ.`;
    goToStep(3);
    showToast("Đặt lại mật khẩu thành công!", "success");
  } catch {
    showAlert("danger", "Không thể cập nhật mật khẩu lúc này. Vui lòng thử lại.");
  } finally {
    resetBtn.disabled = false;
    resetBtn.textContent = "Cập nhật mật khẩu";
  }
});

function goToStep(step) {
  step1El.classList.toggle("hidden", step !== 1);
  step2El.classList.toggle("hidden", step !== 2);
  step3El.classList.toggle("hidden", step !== 3);

  pill1.className = `badge ${step >= 1 ? "badge-teal" : "badge-neutral"}`;
  pill2.className = `badge ${step >= 2 ? "badge-teal" : "badge-neutral"}`;
  pill3.className = `badge ${step >= 3 ? "badge-success" : "badge-neutral"}`;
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
  alertBox.className = `alert alert-${type}`;
  alertBox.innerHTML = `<div>${htmlContent}</div>`;
}

function hideAlert() {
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
