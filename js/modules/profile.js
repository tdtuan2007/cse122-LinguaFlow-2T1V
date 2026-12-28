import { api } from "../api.js";
import {
  requireRole,
  setCurrentUser,
  renderLoading,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell, getInitials } from "./layout.js";

const ROLE_LABELS = {
  student: "Sinh viên",
  teacher: "Giảng viên",
  admin: "Quản trị viên",
};

const ROLE_BADGE_CLASS = {
  student: "badge-amber",
  teacher: "badge-info",
  admin: "badge-amber",
};

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const sessionUser = requireRole(["student", "teacher", "admin"]);

if (sessionUser) {
  renderAppShell({
    role: sessionUser.role,
    activePage: "profile",
    pageTitle: "Hồ sơ cá nhân",
    pageSubtitle: "Quản lý thông tin tài khoản & bảo mật mật khẩu",
    showSearch: false,
  });

  const root = document.getElementById("profile-root");
  let cachedRoleStats = null;

  async function computeRoleStats(user) {
    if (user.role === "teacher") {
      const [users, vocabSets, listeningLessons, quizzes] = await Promise.all([
        api.getAll("users"),
        api.getAll("vocabSets"),
        api.getAll("listeningLessons"),
        api.getAll("quizzes"),
      ]);
      const studentCount = users.filter((u) => u.role === "student").length;
      const materialCount =
        vocabSets.filter((v) => v.status !== "archived").length +
        listeningLessons.filter((l) => l.status !== "archived").length +
        quizzes.filter((q) => q.status !== "archived").length;
      return {
        first: { value: `${studentCount} SV`, label: "Lớp phụ trách" },
        second: { value: `${materialCount} bộ`, label: "Học liệu đã tạo" },
      };
    }

    if (user.role === "admin") {
      const [users, topics] = await Promise.all([
        api.getAll("users"),
        api.getAll("topics"),
      ]);
      const activeTopics = topics.filter((t) => t.status !== "archived").length;
      return {
        first: { value: `${users.length} TK`, label: "Tổng người dùng" },
        second: { value: `${activeTopics} chủ đề`, label: "Đang hoạt động" },
      };
    }

    return {
      first: { value: `${user.learnedCount ?? 0}`, label: "Từ đã học" },
      second: { value: `${user.streak ?? 0} ngày`, label: "Chuỗi Streak" },
    };
  }

  async function loadProfile() {
    renderLoading(root);
    try {
      const freshUser = (await api.getById("users", sessionUser.id)) || sessionUser;
      cachedRoleStats = await computeRoleStats(freshUser);
      renderProfileView(freshUser);
    } catch {
      renderError(root, loadProfile);
    }
  }

  function renderProfileView(user) {
    const roleLabel = ROLE_LABELS[user.role] || "Người dùng";
    const roleBadgeClass = ROLE_BADGE_CLASS[user.role] || "badge-amber";
    const stats = cachedRoleStats || {
      first: { value: `${user.learnedCount ?? 0}`, label: "Từ đã học" },
      second: { value: `${user.streak ?? 0} ngày`, label: "Chuỗi Streak" },
    };
    const statusBadge =
      user.status === "disabled"
        ? `<span class="badge badge-danger">Tài khoản bị khóa</span>`
        : `<span class="badge badge-success">Đang hoạt động</span>`;

    root.innerHTML = `
      <section class="hero-banner">
        <div class="flex items-center gap-4" style="flex-wrap:wrap;">
          <div class="avatar-circle" id="hero-avatar" style="width:68px;height:68px;font-size:24px;background:rgba(255,255,255,0.18);border:2px solid #5eead4;">
            ${getInitials(user.name)}
          </div>
          <div>
            <div class="flex items-center gap-2" style="flex-wrap:wrap;margin-bottom:6px;">
              <span class="badge ${roleBadgeClass}">${roleLabel}</span>
              <span class="badge badge-teal">Cấp độ ${user.level || "B1"}</span>
              ${statusBadge}
            </div>
            <h1 class="text-h2" id="hero-name" style="color:#fff;">${user.name}</h1>
            <p>${user.email} · Tham gia từ ${formatDate(user.createdAt)}</p>
          </div>
        </div>
        <div class="flex gap-3" style="flex-wrap:nowrap;flex-shrink:0;">
          <div style="background:rgba(255,255,255,0.12);border:1px solid rgba(94,234,212,0.35);border-radius:14px;padding:12px 16px;text-align:center;min-width:118px;">
            <div style="font-size:22px;font-weight:800;color:#5eead4;white-space:nowrap;">${stats.first.value}</div>
            <div style="font-size:11.5px;color:#ccfbf1;white-space:nowrap;">${stats.first.label}</div>
          </div>
          <div style="background:rgba(255,255,255,0.12);border:1px solid rgba(251,191,36,0.45);border-radius:14px;padding:12px 16px;text-align:center;min-width:118px;">
            <div style="font-size:22px;font-weight:800;color:#fbbf24;white-space:nowrap;">${stats.second.value}</div>
            <div style="font-size:11.5px;color:#fef3c7;white-space:nowrap;">${stats.second.label}</div>
          </div>
        </div>
      </section>

      <div class="bento-grid">
        <!-- Card 1: Edit Profile Info -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Thông tin cá nhân</h2>
              <p class="text-caption">Cập nhật họ tên, trình độ CEFR và mục tiêu học tập</p>
            </div>
            <span class="badge badge-teal">CRUD · Users</span>
          </div>

          <form id="profile-info-form" novalidate>
            <div class="form-group">
              <label class="form-label" for="pf-name">Họ và tên <span style="color:var(--color-danger);">*</span></label>
              <input class="form-control" id="pf-name" name="name" type="text" value="${escapeAttr(user.name || "")}" required />
              <div class="form-error hidden" id="err-pf-name"></div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="pf-email">Email đăng nhập</label>
                <input class="form-control" id="pf-email" type="email" value="${escapeAttr(user.email || "")}" disabled />
                <div class="form-hint">Email trường không thể tự thay đổi.</div>
              </div>

              <div class="form-group">
                <label class="form-label" for="pf-level">Trình độ CEFR</label>
                <select class="form-select" id="pf-level" name="level">
                  ${LEVELS.map(
                    (lv) => `<option value="${lv}" ${user.level === lv ? "selected" : ""}>Cấp độ ${lv}</option>`
                  ).join("")}
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="pf-bio">Mục tiêu / Giới thiệu ngắn</label>
              <textarea class="form-textarea" id="pf-bio" name="bio" placeholder="Ví dụ: Đạt chứng chỉ B2 Tiếng Anh và luyện 20 từ mới mỗi ngày...">${escapeHtml(user.bio || "")}</textarea>
            </div>

            <div class="flex gap-2" style="justify-content:flex-end;">
              <button type="reset" class="btn btn-secondary btn-sm">Hoàn tác</button>
              <button type="submit" class="btn btn-primary btn-sm" id="btn-save-info">Lưu thay đổi</button>
            </div>
          </form>
        </section>

        <!-- Card 2: Change Password -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Đổi mật khẩu</h2>
              <p class="text-caption">Bảo vệ tài khoản bằng mật khẩu từ 6 ký tự trở lên</p>
            </div>
            <span class="badge badge-amber">Bảo mật</span>
          </div>

          <form id="profile-password-form" novalidate>
            <div class="form-group">
              <label class="form-label" for="pw-current">Mật khẩu hiện tại <span style="color:var(--color-danger);">*</span></label>
              <input class="form-control" id="pw-current" type="password" autocomplete="current-password" placeholder="Nhập mật khẩu hiện tại" />
              <div class="form-error hidden" id="err-pw-current"></div>
            </div>

            <div class="form-group">
              <label class="form-label" for="pw-new">Mật khẩu mới <span style="color:var(--color-danger);">*</span></label>
              <input class="form-control" id="pw-new" type="password" autocomplete="new-password" placeholder="Tối thiểu 6 ký tự" />
              <div class="form-error hidden" id="err-pw-new"></div>
            </div>

            <div class="form-group">
              <label class="form-label" for="pw-confirm">Xác nhận mật khẩu mới <span style="color:var(--color-danger);">*</span></label>
              <input class="form-control" id="pw-confirm" type="password" autocomplete="new-password" placeholder="Nhập lại mật khẩu mới" />
              <div class="form-error hidden" id="err-pw-confirm"></div>
            </div>

            <div class="flex gap-2" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-accent btn-sm" id="btn-save-pw">Cập nhật mật khẩu</button>
            </div>
          </form>
        </section>
      </div>
    `;

    bindForms(user);
  }

  function bindForms(user) {
    const infoForm = document.getElementById("profile-info-form");
    const pwForm = document.getElementById("profile-password-form");

    infoForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const nameInput = document.getElementById("pf-name");
      const levelSelect = document.getElementById("pf-level");
      const bioInput = document.getElementById("pf-bio");
      const errName = document.getElementById("err-pf-name");

      const name = nameInput.value.trim();
      clearFieldError(nameInput, errName);

      if (name.length < 3) {
        setFieldError(nameInput, errName, "Họ và tên phải có ít nhất 3 ký tự.");
        return;
      }

      const saveBtn = document.getElementById("btn-save-info");
      saveBtn.disabled = true;
      saveBtn.textContent = "Đang lưu...";

      try {
        const updated =
          (await api.update("users", user.id, {
            name,
            level: levelSelect.value,
            bio: bioInput.value.trim(),
          })) || { ...user, name, level: levelSelect.value, bio: bioInput.value.trim() };

        setCurrentUser(updated);
        showToast("Đã cập nhật hồ sơ cá nhân thành công!", "success");

        // Sync topbar user chip immediately
        const chipName = document.querySelector(".user-chip-name");
        const chipAv = document.querySelector(".user-chip .avatar-circle");
        if (chipName) chipName.textContent = updated.name;
        if (chipAv) chipAv.textContent = getInitials(updated.name);

        renderProfileView(updated);
      } catch {
        showToast("Không thể lưu hồ sơ. Vui lòng thử lại!", "error");
        saveBtn.disabled = false;
        saveBtn.textContent = "Lưu thay đổi";
      }
    });

    pwForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const curInput = document.getElementById("pw-current");
      const newInput = document.getElementById("pw-new");
      const cfInput = document.getElementById("pw-confirm");

      const errCur = document.getElementById("err-pw-current");
      const errNew = document.getElementById("err-pw-new");
      const errCf = document.getElementById("err-pw-confirm");

      clearFieldError(curInput, errCur);
      clearFieldError(newInput, errNew);
      clearFieldError(cfInput, errCf);

      const curVal = curInput.value;
      const newVal = newInput.value;
      const cfVal = cfInput.value;

      let valid = true;
      if (!curVal) {
        setFieldError(curInput, errCur, "Vui lòng nhập mật khẩu hiện tại.");
        valid = false;
      } else if (user.password && curVal !== user.password) {
        setFieldError(curInput, errCur, "Mật khẩu hiện tại không chính xác.");
        valid = false;
      }

      if (newVal.length < 6) {
        setFieldError(newInput, errNew, "Mật khẩu mới phải từ 6 ký tự trở lên.");
        valid = false;
      } else if (newVal === curVal) {
        setFieldError(newInput, errNew, "Mật khẩu mới không được trùng mật khẩu cũ.");
        valid = false;
      }

      if (cfVal !== newVal) {
        setFieldError(cfInput, errCf, "Mật khẩu xác nhận chưa trùng khớp.");
        valid = false;
      }

      if (!valid) return;

      const btn = document.getElementById("btn-save-pw");
      btn.disabled = true;
      btn.textContent = "Đang cập nhật...";

      try {
        const updated =
          (await api.update("users", user.id, { password: newVal })) || {
            ...user,
            password: newVal,
          };
        user.password = newVal;
        setCurrentUser(updated);
        pwForm.reset();
        showToast("Đổi mật khẩu thành công!", "success");
      } catch {
        showToast("Lỗi khi đổi mật khẩu. Vui lòng thử lại!", "error");
      } finally {
        btn.disabled = false;
        btn.textContent = "Cập nhật mật khẩu";
      }
    });
  }

  function setFieldError(input, errEl, message) {
    input.classList.add("is-invalid");
    errEl.textContent = message;
    errEl.classList.remove("hidden");
  }

  function clearFieldError(input, errEl) {
    input.classList.remove("is-invalid");
    errEl.textContent = "";
    errEl.classList.add("hidden");
  }

  function formatDate(iso) {
    if (!iso) return "2026";
    try {
      return new Date(iso).toLocaleDateString("vi-VN");
    } catch {
      return "2026";
    }
  }

  function escapeAttr(str) {
    return String(str).replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  loadProfile();
}
