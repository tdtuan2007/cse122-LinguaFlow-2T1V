import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderError,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["admin"]);

if (sessionUser) {
  let users = [];

  renderAppShell({
    role: "admin",
    activePage: "admin-user-management",
    pageTitle: "Quản lý tài khoản",
    pageSubtitle: "Tạo mới, phân quyền vai trò, cấp độ CEFR & khóa/mở khóa tài khoản",
    searchPlaceholder: "Tìm người dùng theo họ tên hoặc email...",
  });

  const root = document.getElementById("admin-users-root");

  async function loadUsers() {
    renderLoading(root);
    try {
      users = await api.getAll("users");
      renderSummary();
    } catch {
      renderError(root, loadUsers);
    }
  }

  function renderSummary() {
    const total = users.length;
    const students = users.filter((u) => u.role === "student").length;
    const staff = users.filter((u) => u.role === "teacher" || u.role === "admin").length;
    const locked = users.filter((u) => u.status === "disabled").length;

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
        <div class="card-header">
          <div>
            <h2 class="card-title">Danh sách tài khoản hệ thống</h2>
            <p class="text-caption">Đã đồng bộ ${total} tài khoản từ Mock API.</p>
          </div>
        </div>
        <div id="users-table-host"></div>
      </section>
    `;
  }

  loadUsers();
}
