/* ==========================================================================
   LinguaFlow — Student Quiz & Instant Explanation Module (js/modules/student-quiz.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-07 (Điểm nhấn 3: Quiz giải thích)
   ========================================================================== */

import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["student", "admin"]);

if (sessionUser) {
  const state = {
    quizzes: [],
    topicsMap: new Map(),
    myResults: [],
    filterLevel: "ALL",
    searchQuery: "",
  };

  renderAppShell({
    role: "student",
    activePage: "student-quiz",
    pageTitle: "Trắc nghiệm Quiz & Giải thích ngay",
    pageSubtitle: "Đếm giờ làm bài · Chấm điểm tức thì · Giải thích chi tiết từng đáp án đúng/sai",
    searchPlaceholder: "Tìm bài Quiz theo tiêu đề, chủ đề, cấp độ...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      renderCatalogView();
    },
  });

  const root = document.getElementById("student-quiz-root");

  function escapeHtml(value = "") {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function formatDateVi(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  }

  function renderCatalogView() {
    const filtered = state.quizzes.filter((q) => {
      if (q.status === "archived") return false;
      if (state.filterLevel !== "ALL" && String(q.level).toUpperCase() !== state.filterLevel) {
        return false;
      }
      if (state.searchQuery) {
        const topicName = state.topicsMap.get(String(q.topicId)) || "";
        const hay = `${q.title} ${q.level} ${topicName}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    const bestScoreByQuiz = new Map();
    for (const r of state.myResults) {
      const key = String(r.quizId);
      const prev = bestScoreByQuiz.get(key);
      if (prev === undefined || Number(r.score) > prev) {
        bestScoreByQuiz.set(key, Number(r.score));
      }
    }

    const cardsHtml =
      filtered.length > 0
        ? `<div class="bento-grid-3">
            ${filtered
              .map((q) => {
                const topicName = state.topicsMap.get(String(q.topicId)) || "Tiếng Anh tổng hợp";
                const best = bestScoreByQuiz.get(String(q.id));
                const qCount = Array.isArray(q.questions) ? q.questions.length : 0;
                return `
                  <article class="card sq-quiz-card">
                    <div class="topic-card-head">
                      <span class="badge badge-teal">CEFR ${escapeHtml(q.level || "B1")}</span>
                      ${
                        best !== undefined
                          ? `<span class="badge badge-success">Cao nhất: ${best}/10</span>`
                          : `<span class="badge badge-neutral">Chưa làm</span>`
                      }
                    </div>
                    <h2 class="text-h3">${escapeHtml(q.title)}</h2>
                    <p class="text-caption">
                      Chủ đề: <strong>${escapeHtml(topicName)}</strong> · ${qCount} câu hỏi · ${Number(q.durationMinutes) || 10} phút
                    </p>
                    <button type="button" class="btn btn-primary w-full mt-2 sq-start-btn" data-quiz-id="${q.id}">
                      ${best !== undefined ? "Làm lại bài Quiz →" : "Bắt đầu làm Quiz →"}
                    </button>
                  </article>
                `;
              })
              .join("")}
          </div>`
        : `<div id="sq-empty-catalog"></div>`;

    const quizTitleMap = new Map(state.quizzes.map((q) => [String(q.id), q.title]));
    const historyHtml =
      state.myResults.length > 0
        ? `<div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Bài Quiz</th>
                  <th>Điểm số</th>
                  <th>Số câu đúng</th>
                  <th>Thời gian</th>
                  <th>Ngày hoàn thành</th>
                </tr>
              </thead>
              <tbody>
                ${state.myResults
                  .slice(0, 8)
                  .map(
                    (r) => `
                  <tr>
                    <td><strong>${escapeHtml(quizTitleMap.get(String(r.quizId)) || `Quiz #${r.quizId}`)}</strong></td>
                    <td><span class="badge ${Number(r.score) >= 8 ? "badge-success" : "badge-amber"}">${r.score} / 10</span></td>
                    <td>${r.correctCount} / ${r.totalQuestions} câu</td>
                    <td>${formatSec(r.timeSpentSec)}</td>
                    <td>${formatDateVi(r.completedAt || r.createdAt)}</td>
                  </tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>`
        : `<p class="text-body text-muted">Bạn chưa hoàn thành bài Quiz nào. Chọn một bộ Quiz phía trên để bắt đầu!</p>`;

    root.innerHTML = `
      <div class="filter-bar">
        <div class="chip-group" id="sq-level-filters" role="group" aria-label="Lọc cấp độ Quiz">
          <button type="button" class="chip ${state.filterLevel === "ALL" ? "active" : ""}" data-level="ALL">Tất cả cấp độ</button>
          <button type="button" class="chip ${state.filterLevel === "A2" ? "active" : ""}" data-level="A2">A2 · Sơ cấp</button>
          <button type="button" class="chip ${state.filterLevel === "B1" ? "active" : ""}" data-level="B1">B1 · Trung cấp</button>
          <button type="button" class="chip ${state.filterLevel === "B2" ? "active" : ""}" data-level="B2">B2 · Trung cao cấp</button>
        </div>
        <span class="badge badge-teal">${filtered.length} bộ Quiz sẵn có</span>
      </div>

      ${cardsHtml}

      <section class="card mt-4" aria-labelledby="sq-history-title">
        <div class="card-header">
          <h2 class="card-title" id="sq-history-title">Lịch sử làm Quiz của bạn (${state.myResults.length} lần)</h2>
        </div>
        ${historyHtml}
      </section>
    `;

    const emptySlot = document.getElementById("sq-empty-catalog");
    if (emptySlot) {
      renderEmpty(emptySlot, "Không có bài Quiz nào phù hợp với cấp độ hoặc từ khóa bạn tìm.");
    }

    document.getElementById("sq-level-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-level]");
      if (!btn) return;
      state.filterLevel = btn.dataset.level || "ALL";
      renderCatalogView();
    });

    root.querySelectorAll(".sq-start-btn[data-quiz-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const quiz = state.quizzes.find((q) => String(q.id) === String(btn.dataset.quizId));
        if (quiz) {
          showToast(`Đã chọn bài Quiz: "${quiz.title}" (${(quiz.questions || []).length} câu).`, "success");
        }
      });
    });
  }

  async function loadQuizzes() {
    renderLoading(root);
    try {
      const [quizzes, topics, quizResults] = await Promise.all([
        api.getAll("quizzes"),
        api.getAll("topics"),
        api.getAll("quizResults"),
      ]);

      state.quizzes = (Array.isArray(quizzes) ? quizzes : []).filter((q) => q.status !== "archived");
      state.topicsMap = new Map(
        (Array.isArray(topics) ? topics : []).map((t) => [String(t.id), t.name])
      );
      state.myResults = (Array.isArray(quizResults) ? quizResults : [])
        .filter((r) => String(r.studentId) === String(sessionUser.id))
        .sort((a, b) => new Date(b.completedAt || b.createdAt) - new Date(a.completedAt || a.createdAt));

      renderCatalogView();
    } catch (err) {
      console.error("Failed to load quizzes:", err);
      renderError(root, loadQuizzes);
    }
  }

  loadQuizzes();
}
