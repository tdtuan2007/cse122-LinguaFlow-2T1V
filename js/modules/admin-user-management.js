import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
} from "../main.js";
import { renderAppShell, getInitials } from "./layout.js";

const ROLE_META = {
  student: { label: "Sinh viên", badgeClass: "badge-teal" },
  teacher: { label: "Giảng viên", badgeClass: "badge-info" },
  admin: { label: "Quản trị viên", badgeClass: "badge-amber" },
};

const sessionUser = requireRole(["admin"]);

if (sessionUser) {
  const urlParams = new URLSearchParams(window.location.search);
  const initialStatus = urlParams.get("status") === "disabled" ? "disabled" : "all";

  let state = {
    users: [],
    roleFilter: "all",
    statusFilter: initialStatus,
    searchTerm: "",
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
          </div>
        </div>

        <div id="users-table-host"></div>
      </section>
    `;

    renderUsersTable();
    bindFilterEvents();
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
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function bindFilterEvents() {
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
