import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["admin"]);

if (sessionUser) {
  let state = {
    users: [],
    topics: [],
    vocabSets: [],
    listeningLessons: [],
    quizzes: [],
    submissions: [],
    progressLogs: [],
  };

  renderAppShell({
    role: "admin",
    activePage: "admin-dashboard",
    pageTitle: "Tổng quan Quản trị",
    pageSubtitle: "Thống kê người dùng, kho học liệu & nhật ký hoạt động hệ thống",
    searchPlaceholder: "Tìm trong nhật ký hoạt động...",
  });

  const root = document.getElementById("admin-dashboard-root");

  async function loadDashboard(showNotify = false) {
    renderLoading(root);
    try {
      const [
        users,
        topics,
        vocabSets,
        listeningLessons,
        quizzes,
        submissions,
        progressLogs,
      ] = await Promise.all([
        api.getAll("users"),
        api.getAll("topics"),
        api.getAll("vocabSets"),
        api.getAll("listeningLessons"),
        api.getAll("quizzes"),
        api.getAll("submissions"),
        api.getAll("progressLogs"),
      ]);

      state = {
        ...state,
        users,
        topics,
        vocabSets,
        listeningLessons,
        quizzes,
        submissions,
        progressLogs,
      };

      renderDashboard();
      if (showNotify) {
        showToast("Đã làm mới dữ liệu quản trị từ Mock API!", "success");
      }
    } catch {
      renderError(root, () => loadDashboard(false));
    }
  }

  function renderDashboard() {
    const totalUsers = state.users.length;
    const activeUsers = state.users.filter((u) => u.status !== "disabled").length;
    const lockedUsers = state.users.filter((u) => u.status === "disabled");

    const activeTopics = state.topics.filter((t) => t.status !== "archived").length;
    const activeVocab = state.vocabSets.filter((v) => v.status !== "archived").length;
    const activeListening = state.listeningLessons.filter((l) => l.status !== "archived").length;
    const activeQuizzes = state.quizzes.filter((q) => q.status !== "archived").length;

    root.innerHTML = `
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <div class="flex items-center gap-2" style="flex-wrap:wrap;margin-bottom:8px;">
            <span class="badge badge-amber">ADMIN CONSOLE · BTL-07</span>
            <span class="badge badge-teal">10 THỰC THỂ DB.JSON</span>
          </div>
          <h1 class="text-h2" style="color:#fff;">Bảng điều khiển Quản trị viên — ${escapeHtml(sessionUser.name)}</h1>
          <p>Giám sát ${totalUsers} tài khoản, ${activeTopics + activeVocab} chủ đề &amp; bộ từ vựng, ${activeListening + activeQuizzes} bài nghe &amp; Quiz toàn hệ thống LinguaFlow.</p>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-refresh-admin">Làm mới dữ liệu</button>
          <a class="btn btn-accent btn-sm" href="admin-user-management.html">Quản lý tài khoản →</a>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Chỉ số tổng quan hệ thống">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tổng người dùng</div>
            <div class="kpi-value">${totalUsers}</div>
            <div class="kpi-meta">${activeUsers} hoạt động · ${lockedUsers.length} tạm khóa</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Chủ đề &amp; Bộ từ</div>
            <div class="kpi-value">${activeTopics + activeVocab}</div>
            <div class="kpi-meta">${activeTopics} chủ đề · ${activeVocab} bộ từ vựng</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>
          </span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Bài nghe &amp; Quiz</div>
            <div class="kpi-value">${activeListening + activeQuizzes}</div>
            <div class="kpi-meta">${activeListening} bài nghe · ${activeQuizzes} bộ Quiz</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
          </span>
        </article>

        <a class="kpi-card" href="admin-user-management.html?status=disabled" style="color:inherit;">
          <div>
            <div class="kpi-label">Tài khoản tạm khóa</div>
            <div class="kpi-value" style="color:${lockedUsers.length > 0 ? "var(--color-danger)" : "var(--color-success)"};">${lockedUsers.length}</div>
            <div class="kpi-meta">${lockedUsers.length > 0 ? "Bấm để xem &amp; mở khóa →" : "Không có tài khoản bị khóa"}</div>
          </div>
          <span class="kpi-icon danger" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          </span>
        </a>
      </section>
    `;

    const refreshBtn = document.getElementById("btn-refresh-admin");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => loadDashboard(true));
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  loadDashboard(false);
}
