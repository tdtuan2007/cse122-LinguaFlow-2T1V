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
  const SETTINGS_KEY = "linguaflow_settings";
  const LETTERS = ["A", "B", "C", "D"];

  function isQuizSoundEnabled() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed.quizSound === "boolean") {
        return parsed.quizSound;
      }
    } catch {
      // Ignore malformed settings JSON
    }
    return true;
  }

  function playQuizFeedbackTone(isCorrect) {
    if (!isQuizSoundEnabled()) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const notes = isCorrect ? [523.25, 659.25] : [260, 200];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isCorrect ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.08, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.15);
      });
      setTimeout(() => ctx.close?.(), 400);
    } catch {
      // Ignore audio policy errors when AudioContext is unavailable
    }
  }

  const state = {
    quizzes: [],
    topicsMap: new Map(),
    myResults: [],
    filterLevel: "ALL",
    searchQuery: "",
    // Active quiz session state
    mode: "catalog", // catalog | taking | summary
    activeQuiz: null,
    currentQIdx: 0,
    selections: {}, // { qIdx: optIdx }
    checkedMap: {}, // { qIdx: true }
    remainingSec: 0,
    totalDurationSec: 0,
    latestSummary: null,
    isSubmitting: false,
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
    state.latestSummary = null;

    countdownHandle = setInterval(() => {
      state.remainingSec -= 1;
      const timerEl = document.getElementById("sq-timer-pill");
      if (timerEl) {
        timerEl.textContent = `⏱ ${formatSec(state.remainingSec)}`;
        timerEl.classList.toggle("sq-timer-urgent", state.remainingSec <= 60);
      }
      if (state.remainingSec <= 0) {
        stopTimer();
        showToast("Hết thời gian làm bài! Hệ thống tự động chấm điểm.", "error");
        finishQuiz();
      }
    }, 1000);

    renderPage();
  }

  async function finishQuiz() {
    if (!state.activeQuiz || state.isSubmitting) return;
    stopTimer();
    state.isSubmitting = true;

    const questions = state.activeQuiz.questions || [];
    let correctCount = 0;
    questions.forEach((q, idx) => {
      state.checkedMap[idx] = true;
      if (state.selections[idx] === q.answer) {
        correctCount += 1;
      }
    });

    const totalQuestions = questions.length;
    const score = totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 10).toFixed(1)) : 0;
    const timeSpentSec = Math.max(5, state.totalDurationSec - state.remainingSec);
    const nowIso = new Date().toISOString();

    try {
      const savedResult = await api.create("quizResults", {
        quizId: state.activeQuiz.id,
        studentId: sessionUser.id,
        score,
        correctCount,
        totalQuestions,
        timeSpentSec,
        status: "completed",
        completedAt: nowIso,
      });

      state.myResults.unshift(savedResult);

      await api.create("progressLogs", {
        studentId: sessionUser.id,
        activityType: "quiz",
        targetId: state.activeQuiz.id,
        durationMinutes: Math.max(1, Math.round(timeSpentSec / 60)),
        score,
        status: "completed",
        loggedAt: nowIso,
      });

      showToast(`Đã nộp bài Quiz! Kết quả: ${score}/10 (${correctCount}/${totalQuestions} câu đúng).`, "success");
    } catch (err) {
      console.error("Failed to save quiz result:", err);
      showToast("Đã chấm điểm nhưng không thể lưu lịch sử lúc này.", "error");
    } finally {
      state.latestSummary = {
        score,
        correctCount,
        totalQuestions,
        timeSpentSec,
      };
      state.mode = "summary";
      state.isSubmitting = false;
      renderPage();
    }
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
                : `<button type="button" class="btn btn-primary" id="sq-btn-submit">Nộp bài &amp; Lưu điểm</button>`
            }
            ${
              state.currentQIdx < questions.length - 1
                ? `<button type="button" class="btn btn-secondary" id="sq-btn-submit-early">Nộp bài</button>`
                : ""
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
      playQuizFeedbackTone(ok);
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

    document.getElementById("sq-btn-submit")?.addEventListener("click", finishQuiz);
    document.getElementById("sq-btn-submit-early")?.addEventListener("click", finishQuiz);
  }

  function renderSummaryView() {
    const quiz = state.activeQuiz;
    const sum = state.latestSummary;
    const questions = quiz?.questions || [];

    const breakdownHtml = questions
      .map((q, idx) => {
        const picked = state.selections[idx];
        const ok = picked === q.answer;
        const pickedLabel =
          picked !== undefined ? `${LETTERS[picked]}. ${q.options[picked]}` : "Chưa chọn đáp án";
        const correctLabel = `${LETTERS[q.answer]}. ${q.options[q.answer]}`;

        return `
          <article class="sq-review-item ${ok ? "is-correct" : "is-wrong"}">
            <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;margin-bottom:6px;">
              <strong>Câu ${idx + 1}: ${escapeHtml(q.question)}</strong>
              <span class="badge ${ok ? "badge-success" : "badge-danger"}">${ok ? "✓ Đúng" : "✕ Sai"}</span>
            </div>
            <div class="text-caption">
              Bạn chọn: <strong>${escapeHtml(pickedLabel)}</strong> · Đáp án đúng: <strong>${escapeHtml(correctLabel)}</strong>
            </div>
            <div class="explanation-box" style="margin-top:8px;">
              <strong>Giải thích:</strong> ${escapeHtml(q.explanation || "")}
            </div>
          </article>
        `;
      })
      .join("");

    root.innerHTML = `
      <section class="card sq-summary-hero mb-4" style="text-align:center;">
        <span class="badge ${sum.score >= 8 ? "badge-success" : "badge-amber"}">HOÀN THÀNH BÀI QUIZ</span>
        <h1 class="text-h2 mt-2">${escapeHtml(quiz.title)}</h1>
        <div class="kpi-value" style="font-size:44px;line-height:52px;margin:12px 0;">
          ${sum.score} / 10 điểm
        </div>
        <p class="text-body text-muted">
          Trả lời đúng <strong>${sum.correctCount} / ${sum.totalQuestions}</strong> câu · Thời gian làm bài: <strong>${formatSec(sum.timeSpentSec)}</strong>
        </p>

        <div class="flex gap-3 mt-4" style="justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary" id="sq-btn-retake">Làm lại Quiz này</button>
          <button type="button" class="btn btn-secondary" id="sq-btn-back-catalog">← Chọn bài Quiz khác</button>
          <a class="btn btn-ghost" href="student-dashboard.html">Xem Dashboard</a>
        </div>
      </section>

      <section class="card" aria-labelledby="sq-review-heading">
        <div class="card-header">
          <h2 class="card-title" id="sq-review-heading">Chi tiết đáp án &amp; Giải thích từng câu</h2>
        </div>
        <div class="sq-review-list">${breakdownHtml}</div>
      </section>
    `;

    document.getElementById("sq-btn-retake")?.addEventListener("click", () => startQuiz(quiz.id));
    document.getElementById("sq-btn-back-catalog")?.addEventListener("click", () => {
      state.mode = "catalog";
      renderPage();
    });
  }

  function renderPage() {
    if (state.mode === "taking" && state.activeQuiz) {
      renderTakingView();
    } else if (state.mode === "summary" && state.activeQuiz && state.latestSummary) {
      renderSummaryView();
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
