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
  const LETTERS = ["A", "B", "C", "D"];

  const state = {
    quizzes: [],
    topicsMap: new Map(),
    myResults: [],
    filterLevel: "ALL",
    searchQuery: "",
    // Active quiz session state
    mode: "catalog", // catalog | taking
    activeQuiz: null,
    currentQIdx: 0,
    selections: {}, // { qIdx: optIdx }
    checkedMap: {}, // { qIdx: true }
    remainingSec: 0,
    totalDurationSec: 0,
  };

  let countdownHandle = null;

  renderAppShell({
    role: "student",
    activePage: "student-quiz",
    pageTitle: "Trắc nghiệm Quiz & Giải thích ngay",
    pageSubtitle: "Đếm giờ làm bài · Chấm điểm tức thì · Giải thích chi tiết từng đáp án đúng/sai",
    searchPlaceholder: "Tìm bài Quiz theo tiêu đề, chủ đề, cấp độ...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      if (state.mode === "catalog") {
        renderPage();
      }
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

  function stopTimer() {
    if (countdownHandle) {
      clearInterval(countdownHandle);
      countdownHandle = null;
    }
  }

  function startQuiz(quizId) {
    const quiz = state.quizzes.find((q) => String(q.id) === String(quizId));
    if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
      showToast("Bài Quiz này chưa có câu hỏi nào.", "error");
      return;
    }

    stopTimer();
    const durationSec = Math.max(60, (Number(quiz.durationMinutes) || 10) * 60);
    state.mode = "taking";
    state.activeQuiz = quiz;
    state.currentQIdx = 0;
    state.selections = {};
    state.checkedMap = {};
    state.totalDurationSec = durationSec;
    state.remainingSec = durationSec;

    countdownHandle = setInterval(() => {
      state.remainingSec -= 1;
      const timerEl = document.getElementById("sq-timer-pill");
      if (timerEl) {
        timerEl.textContent = `⏱ ${formatSec(state.remainingSec)}`;
        timerEl.classList.toggle("sq-timer-urgent", state.remainingSec <= 60);
      }
      if (state.remainingSec <= 0) {
        stopTimer();
        gradeAllQuestions();
        showToast("Hết thời gian làm bài! Đã chấm đáp án tất cả câu hỏi.", "error");
      }
    }, 1000);

    renderPage();
  }

  function gradeAllQuestions() {
    if (!state.activeQuiz) return;
    stopTimer();
    const questions = state.activeQuiz.questions || [];
    let correctCount = 0;
    questions.forEach((q, idx) => {
      state.checkedMap[idx] = true;
      if (state.selections[idx] === q.answer) {
        correctCount += 1;
      }
    });
    const score = questions.length > 0 ? Number(((correctCount / questions.length) * 10).toFixed(1)) : 0;
    showToast(`Kết quả tạm tính: ${score}/10 (${correctCount}/${questions.length} câu đúng).`, "success");
    renderPage();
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
      renderPage();
    });

    root.querySelectorAll(".sq-start-btn[data-quiz-id]").forEach((btn) => {
      btn.addEventListener("click", () => startQuiz(btn.dataset.quizId));
    });
  }

  function renderTakingView() {
    const quiz = state.activeQuiz;
    const questions = quiz.questions || [];
    const q = questions[state.currentQIdx];
    const selectedOpt = state.selections[state.currentQIdx];
    const isChecked = Boolean(state.checkedMap[state.currentQIdx]);
    const isCorrect = isChecked && selectedOpt === q.answer;
    const answeredTotal = Object.keys(state.selections).length;

    const paletteHtml = questions
      .map((item, idx) => {
        let cls = "sq-pal-btn";
        let suffix = "";
        if (idx === state.currentQIdx) cls += " is-current";
        if (state.checkedMap[idx]) {
          if (state.selections[idx] === item.answer) {
            cls += " is-correct";
            suffix = " ✓";
          } else {
            cls += " is-wrong";
            suffix = " ✕";
          }
        } else if (state.selections[idx] !== undefined) {
          cls += " is-answered";
        }
        return `<button type="button" class="${cls}" data-q-idx="${idx}">Câu ${idx + 1}${suffix}</button>`;
      })
      .join("");

    const optionsHtml = q.options
      .map((opt, idx) => {
        let cls = "quiz-option";
        let tag = "";
        if (isChecked) {
          if (idx === q.answer) {
            cls += " is-correct";
            tag = `<span class="quiz-status-tag">✓ Đáp án đúng</span>`;
          } else if (idx === selectedOpt) {
            cls += " is-wrong";
            tag = `<span class="quiz-status-tag">✕ Bạn đã chọn</span>`;
          }
        } else if (idx === selectedOpt) {
          cls += " is-selected";
        }

        return `
          <button
            type="button"
            class="${cls}"
            data-opt-idx="${idx}"
            ${isChecked ? "disabled" : ""}
          >
            <span class="quiz-letter">${LETTERS[idx] || idx + 1}</span>
            <span class="quiz-opt-label">${escapeHtml(opt)}</span>
            ${tag}
          </button>
        `;
      })
      .join("");

    const explanationHtml = isChecked
      ? `
        <div class="explanation-box" role="status">
          <div style="font-weight:800;margin-bottom:4px;">
            ${isCorrect ? "✓ Chính xác! Giải thích chi tiết:" : "✕ Chưa chính xác — Lý do đáp án đúng:"}
          </div>
          <div>${escapeHtml(q.explanation || "Xem lại kiến thức ngữ pháp và từ vựng liên quan.")}</div>
        </div>
      `
      : "";

    root.innerHTML = `
      <!-- Quiz Header Bar -->
      <div class="card sq-active-header mb-4">
        <div class="sq-active-top">
          <div>
            <span class="badge badge-teal">CEFR ${escapeHtml(quiz.level || "B1")}</span>
            <h1 class="text-h3 mt-2">${escapeHtml(quiz.title)}</h1>
          </div>
          <div class="flex items-center gap-2" style="flex-wrap:wrap;">
            <span class="badge badge-amber sq-timer-pill ${state.remainingSec <= 60 ? "sq-timer-urgent" : ""}" id="sq-timer-pill">
              ⏱ ${formatSec(state.remainingSec)}
            </span>
            <span class="badge badge-info">Đã chọn ${answeredTotal} / ${questions.length}</span>
            <button type="button" class="btn btn-ghost btn-sm" id="sq-btn-exit">← Danh sách Quiz</button>
          </div>
        </div>

        <div class="sq-palette" id="sq-palette" role="navigation" aria-label="Danh sách câu hỏi">
          ${paletteHtml}
        </div>
      </div>

      <!-- Active Question Card -->
      <section class="card sq-question-card" aria-labelledby="sq-q-heading">
        <div class="preview-stage-top">
          <span class="badge badge-teal">CÂU ${state.currentQIdx + 1} / ${questions.length}</span>
          <span class="text-caption">Chọn đáp án rồi bấm “Kiểm tra câu này” để xem giải thích ngay</span>
        </div>

        <h2 class="text-h3 preview-quiz-question" id="sq-q-heading">
          Câu ${state.currentQIdx + 1}: ${escapeHtml(q.question)}
        </h2>

        <div class="preview-quiz-options" id="sq-options">
          ${optionsHtml}
        </div>

        ${explanationHtml}

        <div class="sq-question-footer">
          <button type="button" class="btn btn-secondary" id="sq-btn-prev" ${state.currentQIdx === 0 ? "disabled" : ""}>
            ← Câu trước
          </button>

          <div class="flex gap-2" style="flex-wrap:wrap;">
            ${
              !isChecked
                ? `<button type="button" class="btn btn-accent" id="sq-btn-check" ${selectedOpt === undefined ? "disabled" : ""}>
                    Kiểm tra câu này
                  </button>`
                : ""
            }
            ${
              state.currentQIdx < questions.length - 1
                ? `<button type="button" class="btn btn-primary" id="sq-btn-next">Câu tiếp theo →</button>`
                : `<button type="button" class="btn btn-primary" id="sq-btn-submit">Chấm toàn bộ bài</button>`
            }
          </div>
        </div>
      </section>
    `;

    document.getElementById("sq-btn-exit")?.addEventListener("click", () => {
      stopTimer();
      state.mode = "catalog";
      renderPage();
    });

    document.getElementById("sq-palette")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-q-idx]");
      if (!btn) return;
      state.currentQIdx = Number(btn.dataset.qIdx) || 0;
      renderPage();
    });

    document.getElementById("sq-options")?.addEventListener("click", (e) => {
      if (isChecked) return;
      const btn = e.target.closest("button[data-opt-idx]");
      if (!btn) return;
      state.selections[state.currentQIdx] = Number(btn.dataset.optIdx);
      renderPage();
    });

    document.getElementById("sq-btn-check")?.addEventListener("click", () => {
      if (state.selections[state.currentQIdx] === undefined) return;
      state.checkedMap[state.currentQIdx] = true;
      const ok = state.selections[state.currentQIdx] === q.answer;
      showToast(ok ? "Chính xác!" : "Chưa đúng — xem giải thích bên dưới nhé!", ok ? "success" : "error");
      renderPage();
    });

    document.getElementById("sq-btn-prev")?.addEventListener("click", () => {
      if (state.currentQIdx > 0) {
        state.currentQIdx -= 1;
        renderPage();
      }
    });

    document.getElementById("sq-btn-next")?.addEventListener("click", () => {
      if (state.currentQIdx < questions.length - 1) {
        state.currentQIdx += 1;
        renderPage();
      }
    });

    document.getElementById("sq-btn-submit")?.addEventListener("click", gradeAllQuestions);
  }

  function renderPage() {
    if (state.mode === "taking" && state.activeQuiz) {
      renderTakingView();
    } else {
      renderCatalogView();
    }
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

      renderPage();
    } catch (err) {
      console.error("Failed to load quizzes:", err);
      renderError(root, loadQuizzes);
    }
  }

  window.addEventListener("beforeunload", stopTimer);
  loadQuizzes();
}
