import { requireRole, renderLoading } from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["admin"]);

if (sessionUser) {
  renderAppShell({
    role: "admin",
    activePage: "admin-dashboard",
    pageTitle: "Tổng quan Quản trị",
    pageSubtitle: "Thống kê người dùng, kho học liệu & nhật ký hoạt động hệ thống",
    searchPlaceholder: "Tìm trong nhật ký hoạt động...",
  });

  const root = document.getElementById("admin-dashboard-root");

  root.innerHTML = `
    <section class="hero-banner">
      <div>
        <div class="flex items-center gap-2" style="flex-wrap:wrap;margin-bottom:8px;">
          <span class="badge badge-amber">ADMIN CONSOLE · BTL-07</span>
          <span class="badge badge-teal">10 THỰC THỂ DB.JSON</span>
        </div>
        <h1 class="text-h2" style="color:#fff;">Bảng điều khiển Quản trị viên — ${sessionUser.name}</h1>
        <p>Khởi tạo khung quản trị tổng quan người dùng, kho học liệu và nhật ký hoạt động LinguaFlow.</p>
      </div>
      <div class="flex gap-2" style="flex-wrap:wrap;">
        <a class="btn btn-accent btn-sm" href="admin-user-management.html">Quản lý tài khoản →</a>
      </div>
    </section>
    <div id="admin-kpi-slot"></div>
  `;

  renderLoading(document.getElementById("admin-kpi-slot"));
}
