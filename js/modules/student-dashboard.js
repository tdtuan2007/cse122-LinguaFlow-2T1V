/* ==========================================================================
   LinguaFlow — Student Dashboard Module (js/modules/student-dashboard.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-06 (Điểm nhấn 4: Tiến độ & Streak)
   ========================================================================== */

import { api } from "../api.js";
import {
  requireRole,
  setCurrentUser,
  renderLoading,
  renderError,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["student", "admin"]);

if (sessionUser) {
  const ICONS = {
    book: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    star: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    clock: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    flame: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c.5 3.8-2.4 6.2-2.4 9.5a4.8 4.8 0 0 0 9.6 0c0-3.5-2.5-6.6-4.7-9.5-.2 1.8-1.3 2.8-2.5 3.6z"/><path d="M10.5 16.5a2.5 2.5 0 0 0 5 0c0-1.4-1-2.5-2.2-3.5-.3 1.2-1.3 1.9-2.8 3.5z"/></svg>`,
  };

  const state = {
    user: sessionUser,
    flashcards: [],
    quizResults: [],
    progressLogs: [],
  };

  renderAppShell({
    role: "student",
    activePage: "student-dashboard",
    pageTitle: "Tổng quan học tập",
    pageSubtitle: "Theo dõi tiến độ từ vựng, điểm Quiz tuần, chuỗi Streak & bài tập",
    searchPlaceholder: "Tìm bài tập, chủ đề hoặc hoạt động...",
    showSearch: true,
  });

  const root = document.getElementById("student-dashboard-root");

  function escapeHtml(value = "") {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getShortName(fullName = "Sinh viên") {
    const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
    if (parts.length <= 2) return fullName;
    return parts.slice(-2).join(" ");
  }

  function renderDashboard() {
    const user = state.user;
    const activeCards = state.flashcards.filter((c) => c.status !== "archived");
    const rememberedCount = activeCards.filter((c) => Boolean(c.remembered)).length;
    const reviewCount = Math.max(0, activeCards.length - rememberedCount);
    const goalPct =
      activeCards.length > 0 ? Math.min(100, Math.round((rememberedCount / activeCards.length) * 100)) : 0;

    const avgQuiz =
      state.quizResults.length > 0
        ? (
            state.quizResults.reduce((sum, q) => sum + (Number(q.score) || 0), 0) /
            state.quizResults.length
          ).toFixed(1)
        : "—";

    const totalMinutes = state.progressLogs.reduce((sum, l) => sum + (Number(l.durationMinutes) || 0), 0);
    const practiceHours =
      totalMinutes > 0 ? `${(totalMinutes / 60).toFixed(1)}h` : "0.0h";

    const ringRadius = 38;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc * (1 - goalPct / 100);

    root.innerHTML = `
      <!-- Top Row: Goal Hero + 4 KPI Cards -->
      <section class="sd-top-grid" aria-label="Tổng quan tiến độ cá nhân">
        <div class="sd-goal-hero">
          <div class="sd-goal-copy">
            <span class="showcase-tag">MỤC TIÊU NGÀY · CEFR ${escapeHtml(user.level || "B1")}</span>
            <h1 class="sd-goal-title">Chào ${escapeHtml(getShortName(user.name))}!</h1>
            <p class="sd-goal-sub">
              Đã ghi nhớ <strong>${rememberedCount}/${activeCards.length}</strong> thẻ hoạt động · Còn <strong>${reviewCount}</strong> thẻ cần ôn lại hôm nay.
            </p>
            <div class="flex gap-2 mt-4" style="flex-wrap:wrap;">
              <a class="btn btn-accent btn-sm" href="student-flashcard.html">
                ${reviewCount > 0 ? `Ôn tiếp ${reviewCount} thẻ ngay →` : "Luyện Flashcard ngay →"}
              </a>
              <a class="btn btn-secondary btn-sm" href="student-quiz.html">Làm Quiz</a>
            </div>
          </div>

          <div class="sd-ring-wrap" aria-label="Tiến độ ghi nhớ ${goalPct}%">
            <svg width="96" height="96" viewBox="0 0 96 96">
              <circle cx="48" cy="48" r="${ringRadius}" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="8" />
              <circle
                cx="48"
                cy="48"
                r="${ringRadius}"
                fill="none"
                stroke="#2dd4bf"
                stroke-width="8"
                stroke-linecap="round"
                stroke-dasharray="${ringCirc.toFixed(1)}"
                stroke-dashoffset="${ringOffset.toFixed(1)}"
                transform="rotate(-90 48 48)"
              />
            </svg>
            <div class="sd-ring-center">
              <strong>${goalPct}%</strong>
              <span>Ghi nhớ</span>
            </div>
          </div>
        </div>

        <div class="sd-kpi-row">
          <article class="kpi-card">
            <div>
              <div class="kpi-label">Từ đã học</div>
              <div class="kpi-value">${Number(user.learnedCount) || 0}</div>
              <div class="kpi-meta" style="color:var(--color-primary);font-weight:600;">${rememberedCount} thẻ đã nhớ</div>
            </div>
            <span class="kpi-icon" aria-hidden="true">${ICONS.book}</span>
          </article>

          <article class="kpi-card">
            <div>
              <div class="kpi-label">Điểm Quiz TB</div>
              <div class="kpi-value" style="color:var(--color-success);">${avgQuiz}</div>
              <div class="kpi-meta">${state.quizResults.length} bài hoàn thành</div>
            </div>
            <span class="kpi-icon success" aria-hidden="true">${ICONS.star}</span>
          </article>

          <article class="kpi-card">
            <div>
              <div class="kpi-label">Giờ luyện tập</div>
              <div class="kpi-value" style="color:var(--color-info);">${practiceHours}</div>
              <div class="kpi-meta">${totalMinutes} phút · ${state.progressLogs.length} phiên</div>
            </div>
            <span class="kpi-icon info" aria-hidden="true">${ICONS.clock}</span>
          </article>

          <article class="kpi-card sd-streak-kpi">
            <div>
              <div class="kpi-label">Chuỗi Streak</div>
              <div class="kpi-value" style="color:var(--color-accent);">${Number(user.streak) || 0} ngày</div>
              <div class="kpi-meta">${(Number(user.streak) || 0) > 0 ? "Đang duy trì tốt" : "Bắt đầu hôm nay"}</div>
            </div>
            <span class="kpi-icon amber" aria-hidden="true">${ICONS.flame}</span>
          </article>
        </div>
      </section>
    `;
  }

  async function loadDashboard() {
    renderLoading(root);
    try {
      const [users, flashcards, quizResults, progressLogs] = await Promise.all([
        api.getAll("users"),
        api.getAll("flashcards"),
        api.getAll("quizResults"),
        api.getAll("progressLogs"),
      ]);

      const userList = Array.isArray(users) ? users : [];
      const freshUser =
        userList.find((u) => String(u.id) === String(sessionUser.id)) ||
        userList.find((u) => String(u.email).toLowerCase() === String(sessionUser.email).toLowerCase()) ||
        sessionUser;

      state.user = freshUser;
      setCurrentUser(freshUser);

      state.flashcards = Array.isArray(flashcards) ? flashcards : [];
      state.quizResults = (Array.isArray(quizResults) ? quizResults : []).filter(
        (r) => String(r.studentId) === String(freshUser.id)
      );
      state.progressLogs = (Array.isArray(progressLogs) ? progressLogs : []).filter(
        (l) => String(l.studentId) === String(freshUser.id)
      );

      renderDashboard();
    } catch (err) {
      console.error("Failed to load student dashboard:", err);
      renderError(root, loadDashboard);
    }
  }

  loadDashboard();
}
