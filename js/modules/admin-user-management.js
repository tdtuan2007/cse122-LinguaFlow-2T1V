import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell, getInitials } from "./layout.js";

const ROLE_META = {
  student: { label: "Sinh viên", badgeClass: "badge-teal" },
  teacher: { label: "Giảng viên", badgeClass: "badge-info" },
  admin: { label: "Quản trị viên", badgeClass: "badge-amber" },
};

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sessionUser = requireRole(["admin"]);

if (sessionUser) {
  const urlParams = new URLSearchParams(window.location.search);
  const initialStatus = urlParams.get("status") === "disabled" ? "disabled" : "all";

  let state = {
    users: [],
    roleFilter: "all",
    statusFilter: initialStatus,
    searchTerm: "",
    editingUser: null,
    confirmUser: null,
  };

  renderAppShell({
    role: "admin",
    activePage: "admin-user-management",
    pageTitle: "Quản lý tài khoản",
    pageSubtitle: "Tạo mới, phân quyền vai trò, cấp độ CEFR & khóa/mở khóa tài khoản",
    searchPlaceholder: "Tìm người dùng theo họ tên hoặc email...",
    onSearch: (val) => {
      state.searchTerm = val.trim().toLowerCase();
      renderUsersTable();
    },
  });

  const root = document.getElementById("admin-users-root");

  async function loadUsers() {
    renderLoading(root);
    try {
      state.users = await api.getAll("users");
      renderPage();
    } catch {
      renderError(root, loadUsers);
    }
  }

  function renderPage() {
    const total = state.users.length;
    const students = state.users.filter((u) => u.role === "student").length;
    const staff = state.users.filter((u) => u.role === "teacher" || u.role === "admin").length;
    const locked = state.users.filter((u) => u.status === "disabled").length;

    root.innerHTML = `
      <!-- KPI Summary -->
      <section class="kpi-grid" aria-label="Thống kê tài khoản">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tổng tài khoản</div>
            <div class="kpi-value">${total}</div>
            <div class="kpi-meta">${total - locked} đang hoạt động</div>
          </div>
          <span class="kpi-icon">All</span>
        </article>
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Sinh viên</div>
            <div class="kpi-value">${students}</div>
            <div class="kpi-meta">Phân hệ học tập SV1</div>
          </div>
          <span class="kpi-icon success">SV</span>
        </article>
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Giảng viên &amp; Admin</div>
            <div class="kpi-value">${staff}</div>
            <div class="kpi-meta">Quản lý nội dung &amp; hệ thống</div>
          </div>
          <span class="kpi-icon info">GV</span>
        </article>
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Đang tạm khóa</div>
            <div class="kpi-value" style="color:${locked > 0 ? "var(--color-danger)" : "var(--color-success)"};">${locked}</div>
            <div class="kpi-meta">Khóa mềm (không xóa cứng)</div>
          </div>
          <span class="kpi-icon danger">!</span>
        </article>
      </section>

      <!-- Main Table Card -->
      <section class="card">
        <div class="filter-bar">
          <div class="chip-group" role="tablist" aria-label="Lọc theo vai trò">
            <button type="button" class="chip ${state.roleFilter === "all" ? "active" : ""}" data-role="all">Tất cả (${total})</button>
            <button type="button" class="chip ${state.roleFilter === "student" ? "active" : ""}" data-role="student">Sinh viên (${students})</button>
            <button type="button" class="chip ${state.roleFilter === "teacher" ? "active" : ""}" data-role="teacher">Giảng viên</button>
            <button type="button" class="chip ${state.roleFilter === "admin" ? "active" : ""}" data-role="admin">Quản trị viên</button>
          </div>

          <div class="flex items-center gap-2" style="flex-wrap:wrap;">
            <select class="form-select" id="filter-status" aria-label="Lọc trạng thái" style="min-height:38px;width:auto;padding:6px 12px;font-size:13px;">
              <option value="all" ${state.statusFilter === "all" ? "selected" : ""}>Mọi trạng thái</option>
              <option value="active" ${state.statusFilter === "active" ? "selected" : ""}>Đang hoạt động</option>
              <option value="disabled" ${state.statusFilter === "disabled" ? "selected" : ""}>Đang tạm khóa</option>
            </select>
            <button type="button" class="btn btn-primary btn-sm" id="btn-open-create">+ Thêm tài khoản</button>
          </div>
        </div>

        <div id="users-table-host"></div>
      </section>

      <!-- Create / Edit User Modal -->
      <div class="modal-backdrop" id="user-form-modal" role="dialog" aria-modal="true" aria-labelledby="modal-user-title">
        <div class="modal">
          <div class="modal-header">
            <h2 class="text-h3" id="modal-user-title">Thêm tài khoản mới</h2>
            <button type="button" class="icon-btn" id="btn-close-form-modal" aria-label="Đóng hộp thoại">✕</button>
          </div>
          <form id="user-modal-form" novalidate>
            <div class="form-group">
              <label class="form-label" for="u-name">Họ và tên <span style="color:var(--color-danger);">*</span></label>
              <input class="form-control" id="u-name" type="text" placeholder="Ví dụ: Nguyễn Minh Quân" required />
              <div class="form-error hidden" id="err-u-name"></div>
            </div>

            <div class="form-group">
              <label class="form-label" for="u-email">Email tài khoản <span style="color:var(--color-danger);">*</span></label>
              <input class="form-control" id="u-email" type="email" placeholder="ten.sv@linguaflow.edu.vn" required />
              <div class="form-error hidden" id="err-u-email"></div>
            </div>

            <div class="form-group">
              <label class="form-label" for="u-password" id="lbl-u-password">Mật khẩu <span style="color:var(--color-danger);">*</span></label>
              <input class="form-control" id="u-password" type="password" placeholder="Tối thiểu 6 ký tự" />
              <div class="form-hint" id="hint-u-password">Dùng để đăng nhập tại trang login.html.</div>
              <div class="form-error hidden" id="err-u-password"></div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="u-role">Vai trò hệ thống</label>
                <select class="form-select" id="u-role">
                  <option value="student">Sinh viên (student)</option>
                  <option value="teacher">Giảng viên (teacher)</option>
                  <option value="admin">Quản trị viên (admin)</option>
                </select>
              </div>
              <div class="form-group">
                <label class="form-label" for="u-level">Cấp độ CEFR</label>
                <select class="form-select" id="u-level">
                  ${LEVELS.map((lv) => `<option value="${lv}">${lv}</option>`).join("")}
                </select>
              </div>
            </div>

            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" for="u-status">Trạng thái tài khoản</label>
              <select class="form-select" id="u-status">
                <option value="active">Đang hoạt động (active)</option>
                <option value="disabled">Tạm khóa đăng nhập (disabled)</option>
              </select>
              <div class="form-error hidden" id="err-u-status"></div>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-form">Hủy</button>
              <button type="submit" class="btn btn-primary btn-sm" id="btn-submit-user">Lưu tài khoản</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Lock / Unlock Confirmation Modal -->
      <div class="modal-backdrop" id="user-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <div class="modal" style="max-width:440px;">
          <div class="modal-header">
            <h2 class="text-h3" id="confirm-title">Xác nhận đổi trạng thái</h2>
            <button type="button" class="icon-btn" id="btn-close-confirm" aria-label="Đóng">✕</button>
          </div>
          <p class="text-body text-muted" id="confirm-desc"></p>
          <div class="modal-footer">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-confirm">Hủy bỏ</button>
            <button type="button" class="btn btn-danger btn-sm" id="btn-do-confirm">Xác nhận</button>
          </div>
        </div>
      </div>
    `;

    renderUsersTable();
    bindPageEvents();
  }

  function renderUsersTable() {
    const host = document.getElementById("users-table-host");
    if (!host) return;

    const filtered = state.users.filter((u) => {
      if (state.roleFilter !== "all" && u.role !== state.roleFilter) return false;
      const st = u.status === "disabled" ? "disabled" : "active";
      if (state.statusFilter !== "all" && st !== state.statusFilter) return false;
      if (state.searchTerm) {
        const hay = `${u.name} ${u.email} ${u.role} ${u.level}`.toLowerCase();
        if (!hay.includes(state.searchTerm)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      renderEmpty(host, "Không có tài khoản nào khớp với điều kiện tìm kiếm / bộ lọc.");
      return;
    }

    host.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Người dùng</th>
              <th>Vai trò</th>
              <th>Cấp độ</th>
              <th>Tiến độ học</th>
              <th>Trạng thái</th>
              <th style="text-align:right;">Hành động</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map((u) => {
                const isSelf = String(u.id) === String(sessionUser.id);
                const isLocked = u.status === "disabled";
                const roleInfo = ROLE_META[u.role] || { label: u.role, badgeClass: "badge-neutral" };
                return `
                  <tr>
                    <td>
                      <div class="flex items-center gap-3">
                        <span class="avatar-circle" style="background:${isLocked ? "#94a3b8" : "var(--color-primary)"};">${getInitials(u.name)}</span>
                        <div>
                          <div style="font-weight:800;color:var(--color-ink);">
                            ${escapeHtml(u.name)}
                            ${isSelf ? '<span class="badge badge-amber" style="margin-left:6px;font-size:10.5px;">Bạn</span>' : ""}
                          </div>
                          <div class="text-caption">${escapeHtml(u.email)}</div>
                        </div>
                      </div>
                    </td>
                    <td><span class="badge ${roleInfo.badgeClass}">${roleInfo.label}</span></td>
                    <td><span class="badge badge-neutral">${escapeHtml(u.level || "B1")}</span></td>
                    <td>
                      <div style="font-weight:700;">${u.learnedCount ?? 0} từ</div>
                      <div class="text-caption">Streak: ${u.streak ?? 0} ngày</div>
                    </td>
                    <td>
                      ${
                        isLocked
                          ? '<span class="badge badge-danger">Tạm khóa</span>'
                          : '<span class="badge badge-success">Hoạt động</span>'
                      }
                    </td>
                    <td style="text-align:right;white-space:nowrap;">
                      <button type="button" class="btn btn-secondary btn-sm" data-edit-id="${u.id}">Sửa</button>
                      ${
                        isSelf
                          ? `<button type="button" class="btn btn-ghost btn-sm" disabled title="Không thể tự khóa tài khoản đang đăng nhập">Khóa</button>`
                          : isLocked
                            ? `<button type="button" class="btn btn-primary btn-sm" data-toggle-id="${u.id}">Mở khóa</button>`
                            : `<button type="button" class="btn btn-danger-soft btn-sm" data-toggle-id="${u.id}">Khóa</button>`
                      }
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;

    host.querySelectorAll("[data-edit-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = state.users.find((u) => String(u.id) === String(btn.dataset.editId));
        if (found) openUserModal(found);
      });
    });

    host.querySelectorAll("[data-toggle-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = state.users.find((u) => String(u.id) === String(btn.dataset.toggleId));
        if (found) openConfirmModal(found);
      });
    });
  }

  function bindPageEvents() {
    root.querySelectorAll("[data-role]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.roleFilter = btn.dataset.role;
        root.querySelectorAll("[data-role]").forEach((b) =>
          b.classList.toggle("active", b.dataset.role === state.roleFilter)
        );
        renderUsersTable();
      });
    });

    const statusSel = document.getElementById("filter-status");
    statusSel.addEventListener("change", () => {
      state.statusFilter = statusSel.value;
      renderUsersTable();
    });

    document.getElementById("btn-open-create").addEventListener("click", () => openUserModal(null));
    document.getElementById("btn-close-form-modal").addEventListener("click", closeUserModal);
    document.getElementById("btn-cancel-form").addEventListener("click", closeUserModal);
    document.getElementById("user-form-modal").addEventListener("click", (e) => {
      if (e.target.id === "user-form-modal") closeUserModal();
    });

    document.getElementById("btn-close-confirm").addEventListener("click", closeConfirmModal);
    document.getElementById("btn-cancel-confirm").addEventListener("click", closeConfirmModal);
    document.getElementById("user-confirm-modal").addEventListener("click", (e) => {
      if (e.target.id === "user-confirm-modal") closeConfirmModal();
    });

    document.getElementById("user-modal-form").addEventListener("submit", handleUserFormSubmit);
    document.getElementById("btn-do-confirm").addEventListener("click", handleConfirmToggle);
  }

  function openUserModal(user) {
    state.editingUser = user;
    const modal = document.getElementById("user-form-modal");
    const title = document.getElementById("modal-user-title");
    const pwLabel = document.getElementById("lbl-u-password");
    const pwHint = document.getElementById("hint-u-password");

    clearAllFormErrors();

    if (user) {
      title.textContent = `Chỉnh sửa tài khoản #${user.id}`;
      document.getElementById("u-name").value = user.name || "";
      document.getElementById("u-email").value = user.email || "";
      document.getElementById("u-password").value = "";
      document.getElementById("u-role").value = user.role || "student";
      document.getElementById("u-level").value = user.level || "B1";
      document.getElementById("u-status").value = user.status === "disabled" ? "disabled" : "active";
      pwLabel.innerHTML = `Mật khẩu mới <span class="text-caption">(để trống nếu giữ nguyên)</span>`;
      pwHint.textContent = "Chỉ nhập khi cần đặt lại mật khẩu cho tài khoản này.";
    } else {
      title.textContent = "Thêm tài khoản mới";
      document.getElementById("user-modal-form").reset();
      document.getElementById("u-role").value = "student";
      document.getElementById("u-level").value = "B1";
      document.getElementById("u-status").value = "active";
      pwLabel.innerHTML = `Mật khẩu <span style="color:var(--color-danger);">*</span>`;
      pwHint.textContent = "Mật khẩu tối thiểu 6 ký tự dùng để đăng nhập.";
    }

    modal.classList.add("is-open");
    document.getElementById("u-name").focus();
  }

  function closeUserModal() {
    document.getElementById("user-form-modal").classList.remove("is-open");
    state.editingUser = null;
  }

  async function handleUserFormSubmit(e) {
    e.preventDefault();
    clearAllFormErrors();

    const nameEl = document.getElementById("u-name");
    const emailEl = document.getElementById("u-email");
    const pwEl = document.getElementById("u-password");
    const roleEl = document.getElementById("u-role");
    const levelEl = document.getElementById("u-level");
    const statusEl = document.getElementById("u-status");

    const name = nameEl.value.trim();
    const email = emailEl.value.trim().toLowerCase();
    const password = pwEl.value;
    const role = roleEl.value;
    const level = levelEl.value;
    const status = statusEl.value;

    let ok = true;
    if (name.length < 3) {
      setFieldError(nameEl, "err-u-name", "Họ và tên phải có ít nhất 3 ký tự.");
      ok = false;
    }

    if (!EMAIL_REGEX.test(email)) {
      setFieldError(emailEl, "err-u-email", "Email không đúng định dạng hợp lệ.");
      ok = false;
    } else {
      const duplicate = state.users.find(
        (u) =>
          u.email.toLowerCase() === email &&
          (!state.editingUser || String(u.id) !== String(state.editingUser.id))
      );
      if (duplicate) {
        setFieldError(emailEl, "err-u-email", "Email này đã tồn tại trên hệ thống.");
        ok = false;
      }
    }

    if (!state.editingUser && password.length < 6) {
      setFieldError(pwEl, "err-u-password", "Mật khẩu tạo mới phải từ 6 ký tự trở lên.");
      ok = false;
    } else if (state.editingUser && password.length > 0 && password.length < 6) {
      setFieldError(pwEl, "err-u-password", "Mật khẩu mới phải từ 6 ký tự trở lên.");
      ok = false;
    }

    if (
      state.editingUser &&
      String(state.editingUser.id) === String(sessionUser.id) &&
      status === "disabled"
    ) {
      setFieldError(statusEl, "err-u-status", "Không thể tự khóa tài khoản Quản trị viên đang đăng nhập.");
      ok = false;
    }

    if (!ok) return;

    const submitBtn = document.getElementById("btn-submit-user");
    submitBtn.disabled = true;
    submitBtn.textContent = "Đang lưu...";

    try {
      if (state.editingUser) {
        const patch = { name, email, role, level, status };
        if (password) patch.password = password;
        await api.update("users", state.editingUser.id, patch);
        showToast(`Đã cập nhật tài khoản ${name}!`, "success");
      } else {
        await api.create("users", {
          name,
          email,
          password,
          role,
          level,
          streak: 0,
          learnedCount: 0,
          status,
        });
        showToast(`Đã tạo tài khoản ${name} thành công!`, "success");
      }

      closeUserModal();
      await loadUsers();
    } catch {
      showToast("Không thể lưu tài khoản. Vui lòng thử lại!", "error");
      submitBtn.disabled = false;
      submitBtn.textContent = "Lưu tài khoản";
    }
  }

  function openConfirmModal(user) {
    state.confirmUser = user;
    const isLocked = user.status === "disabled";
    const title = document.getElementById("confirm-title");
    const desc = document.getElementById("confirm-desc");
    const btn = document.getElementById("btn-do-confirm");

    if (isLocked) {
      title.textContent = "Mở khóa tài khoản?";
      desc.textContent = `Tài khoản "${user.name}" (${user.email}) sẽ được khôi phục sang trạng thái hoạt động (active) và có thể đăng nhập lại ngay.`;
      btn.className = "btn btn-primary btn-sm";
      btn.textContent = "Mở khóa ngay";
    } else {
      title.textContent = "Tạm khóa tài khoản?";
      desc.textContent = `Tài khoản "${user.name}" (${user.email}) sẽ chuyển sang trạng thái tạm khóa (disabled) và bị chặn đăng nhập tại login.html. Dữ liệu học tập vẫn được bảo toàn.`;
      btn.className = "btn btn-danger btn-sm";
      btn.textContent = "Xác nhận khóa";
    }

    document.getElementById("user-confirm-modal").classList.add("is-open");
  }

  function closeConfirmModal() {
    document.getElementById("user-confirm-modal").classList.remove("is-open");
    state.confirmUser = null;
  }

  async function handleConfirmToggle() {
    const target = state.confirmUser;
    if (!target) return;

    const nextStatus = target.status === "disabled" ? "active" : "disabled";
    const btn = document.getElementById("btn-do-confirm");
    btn.disabled = true;

    try {
      await api.update("users", target.id, { status: nextStatus });
      closeConfirmModal();
      showToast(
        nextStatus === "disabled"
          ? `Đã tạm khóa tài khoản ${target.email}.`
          : `Đã mở khóa tài khoản ${target.email}!`,
        "success"
      );
      await loadUsers();
    } catch {
      showToast("Không thể đổi trạng thái tài khoản!", "error");
      btn.disabled = false;
    }
  }

  function setFieldError(input, errId, msg) {
    input.classList.add("is-invalid");
    const errEl = document.getElementById(errId);
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove("hidden");
    }
  }

  function clearAllFormErrors() {
    ["u-name", "u-email", "u-password", "u-status"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove("is-invalid");
    });
    ["err-u-name", "err-u-email", "err-u-password", "err-u-status"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = "";
        el.classList.add("hidden");
      }
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  loadUsers();
}
