/* ==========================================================================
   LinguaFlow — Visitor Preview Page Module (js/modules/visitor-preview.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-05
   ========================================================================== */

import { api } from "../api.js";
import { renderLoading, renderEmpty, renderError, showToast } from "../main.js";
import { renderPublicHeader } from "./layout.js";

const OPTION_LETTERS = ["A", "B", "C", "D"];

let sampleCards = [];
let cardIndex = 0;
let isCardFlipped = false;

let sampleQuestions = [];
let questionIndex = 0;
let selectedOptionIndex = null;
let isQuestionChecked = false;
let quizScore = 0;
let answeredCount = 0;

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

let activeUtterance = null;
let speakTimer = null;

function pickEnglishVoice() {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (voices.length === 0) return null;
  return (
    voices.find((v) => v.localService && /^en[-_]US$/i.test(v.lang)) ||
    voices.find((v) => v.localService && /^en/i.test(v.lang)) ||
    voices.find((v) => /^en[-_]US$/i.test(v.lang)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    null
  );
}

if ("speechSynthesis" in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", pickEnglishVoice);
}

function speakEnglish(text, rate = 1.0) {
  if (!("speechSynthesis" in window)) {
    showToast("Trình duyệt không hỗ trợ phát âm Web Speech API.", "error");
    return;
  }
  const displayRate = Number.isFinite(Number(rate)) ? Number(rate) : 1.0;
  const engineRate = displayRate <= 0.8 ? Math.max(0.45, Number((displayRate * 0.65).toFixed(2))) : displayRate;

  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = null;
  }
  window.speechSynthesis.cancel();

  const voice = pickEnglishVoice();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice?.lang || "en-US";
  if (voice) utterance.voice = voice;
  utterance.rate = engineRate;
  activeUtterance = utterance;

  speakTimer = setTimeout(() => {
    speakTimer = null;
    window.speechSynthesis.speak(utterance);
  }, 40);

  showToast(`Đang đọc (${displayRate}x): "${text}"`, "success");
}

/* ==========================================================================
   Tab Switching
   ========================================================================== */
function switchTab(tabName) {
  const target = tabName === "quiz" ? "quiz" : "flashcard";
  const tabButtons = document.querySelectorAll(".preview-tab[data-tab]");
  tabButtons.forEach((btn) => {
    const isActive = btn.dataset.tab === target;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-selected", String(isActive));
  });

  const fcPanel = document.getElementById("panel-flashcard");
  const qzPanel = document.getElementById("panel-quiz");
  if (fcPanel) fcPanel.classList.toggle("hidden", target !== "flashcard");
  if (qzPanel) qzPanel.classList.toggle("hidden", target !== "quiz");
}

/* ==========================================================================
   Tab 1: 3D Flashcard Preview
   ========================================================================== */
function renderFlashcardView() {
  const root = document.getElementById("flashcard-preview-root");
  if (!root) return;

  if (sampleCards.length === 0) {
    renderEmpty(root, "Chưa có thẻ Flashcard mẫu nào để học thử.");
    return;
  }

  const card = sampleCards[cardIndex];
  const progressPct = Math.round(((cardIndex + 1) / sampleCards.length) * 100);

  const quickPills = sampleCards
    .map(
      (item, idx) => `
      <button
        type="button"
        class="chip ${idx === cardIndex ? "active" : ""}"
        data-card-idx="${idx}"
      >
        ${idx + 1}. ${escapeHtml(item.word)}
      </button>`
    )
    .join("");

  root.innerHTML = `
    <div class="card preview-stage-card">
      <div class="preview-stage-top">
        <div>
          <span class="badge badge-teal">THẺ MẪU ${cardIndex + 1} / ${sampleCards.length}</span>
          <span class="badge badge-neutral" style="margin-left:6px;">${escapeHtml(card.partOfSpeech || "vocab")}</span>
        </div>
        <span class="text-caption">Click vào thẻ để lật 2 mặt (Front / Back)</span>
      </div>

      <div class="preview-progress-track" aria-hidden="true">
        <div class="preview-progress-fill" style="width:${progressPct}%;"></div>
      </div>

      <div class="flashcard-scene">
        <div
          class="flashcard-3d ${isCardFlipped ? "is-flipped" : ""}"
          id="preview-flashcard-3d"
          role="button"
          tabindex="0"
          aria-pressed="${isCardFlipped}"
          aria-label="Lật thẻ flashcard ${escapeHtml(card.word)}"
        >
          <!-- Front Face -->
          <div class="flashcard-face flashcard-front">
            <span class="badge badge-info" style="margin-bottom:14px;">MẶT TRƯỚC · TỪ VỰNG &amp; IPA</span>
            <div class="fc-word">${escapeHtml(card.word)}</div>
            <div class="ipa-text fc-ipa">${escapeHtml(card.ipa || "")}</div>

            <div class="fc-audio-actions">
              <button type="button" class="btn btn-primary btn-sm" id="btn-speak-normal">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                </svg>
                Nghe phát âm (1.0x)
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="btn-speak-slow">
                Nghe chậm (0.75x)
              </button>
            </div>

            <p class="text-caption fc-flip-hint">Nhấn vào thẻ hoặc bấm nút “Lật thẻ” để xem nghĩa &amp; ví dụ</p>
          </div>

          <!-- Back Face -->
          <div class="flashcard-face flashcard-back">
            <span class="badge badge-success" style="margin-bottom:12px;">MẶT SAU · NGHĨA &amp; NGỮ CẢNH</span>
            <div class="fc-back-word">${escapeHtml(card.word)} <span class="ipa-text">${escapeHtml(card.ipa || "")}</span></div>
            <div class="fc-meaning">${escapeHtml(card.meaning)}</div>

            <div class="fc-example-box">
              <div class="text-caption" style="font-weight:700;text-transform:uppercase;margin-bottom:4px;">Câu ví dụ ngữ cảnh</div>
              <p class="text-body">“${escapeHtml(card.example)}”</p>
            </div>

            <button type="button" class="btn btn-secondary btn-sm mt-4" id="btn-speak-example">
              Nghe đọc câu ví dụ
            </button>
          </div>
        </div>
      </div>

      <div class="preview-fc-controls">
        <button type="button" class="btn btn-secondary" id="btn-fc-prev" ${cardIndex === 0 ? "disabled" : ""}>
          ← Thẻ trước
        </button>
        <button type="button" class="btn btn-primary" id="btn-fc-flip">
          ${isCardFlipped ? "Quay lại mặt trước" : "Lật xem mặt sau"}
        </button>
        <button type="button" class="btn btn-secondary" id="btn-fc-next" ${cardIndex === sampleCards.length - 1 ? "disabled" : ""}>
          Thẻ tiếp →
        </button>
      </div>

      <div class="chip-group preview-card-pills" id="preview-card-pills">
        ${quickPills}
      </div>
    </div>
  `;

  const card3d = document.getElementById("preview-flashcard-3d");
  const toggleFlip = () => {
    isCardFlipped = !isCardFlipped;
    card3d.classList.toggle("is-flipped", isCardFlipped);
    card3d.setAttribute("aria-pressed", String(isCardFlipped));
    const flipBtn = document.getElementById("btn-fc-flip");
    if (flipBtn) {
      flipBtn.textContent = isCardFlipped ? "Quay lại mặt trước" : "Lật xem mặt sau";
    }
  };

  if (card3d) {
    card3d.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      toggleFlip();
    });
    card3d.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        toggleFlip();
      }
    });
  }

  document.getElementById("btn-fc-flip")?.addEventListener("click", toggleFlip);

  document.getElementById("btn-speak-normal")?.addEventListener("click", (e) => {
    e.stopPropagation();
    speakEnglish(card.word, 1.0);
  });

  document.getElementById("btn-speak-slow")?.addEventListener("click", (e) => {
    e.stopPropagation();
    speakEnglish(card.word, 0.75);
  });

  document.getElementById("btn-speak-example")?.addEventListener("click", (e) => {
    e.stopPropagation();
    speakEnglish(card.example, 1.0);
  });

  document.getElementById("btn-fc-prev")?.addEventListener("click", () => {
    if (cardIndex > 0) {
      cardIndex -= 1;
      isCardFlipped = false;
      renderFlashcardView();
    }
  });

  document.getElementById("btn-fc-next")?.addEventListener("click", () => {
    if (cardIndex < sampleCards.length - 1) {
      cardIndex += 1;
      isCardFlipped = false;
      renderFlashcardView();
    }
  });

  document.getElementById("preview-card-pills")?.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-card-idx]");
    if (!btn) return;
    cardIndex = Number(btn.dataset.cardIdx) || 0;
    isCardFlipped = false;
    renderFlashcardView();
  });
}

/* ==========================================================================
   Tab 2: Sample Quiz Preview with Instant Grading & Explanation
   ========================================================================== */
function renderQuizView() {
  const root = document.getElementById("quiz-preview-root");
  if (!root) return;

  if (sampleQuestions.length === 0) {
    renderEmpty(root, "Chưa có câu hỏi Quiz mẫu nào để luyện thử.");
    return;
  }

  // Summary screen after finishing last question
  if (questionIndex >= sampleQuestions.length) {
    const pct = Math.round((quizScore / sampleQuestions.length) * 100);
    root.innerHTML = `
      <div class="card preview-quiz-card" style="text-align:center;">
        <span class="badge ${pct >= 60 ? "badge-success" : "badge-amber"}">HOÀN THÀNH QUIZ HỌC THỬ</span>
        <div class="kpi-value" style="font-size:40px;line-height:48px;margin-top:14px;">
          ${quizScore} / ${sampleQuestions.length} câu đúng (${pct}%)
        </div>
        <p class="text-body text-muted" style="max-width:520px;margin:8px auto 22px;">
          Bạn đã trải nghiệm tính năng chấm điểm tức thì và giải thích lỗi sai ngay lập tức của LinguaFlow.
          Đăng ký tài khoản để làm trọn bộ Quiz có đếm giờ và lưu lịch sử điểm số!
        </p>
        <div class="flex gap-3" style="justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="btn-quiz-restart">Làm lại Quiz mẫu</button>
          <a class="btn btn-primary" href="register.html">Đăng ký lưu điểm ngay →</a>
        </div>
      </div>
    `;

    document.getElementById("btn-quiz-restart")?.addEventListener("click", resetQuiz);
    return;
  }

  const item = sampleQuestions[questionIndex];
  const progressPct = Math.round(((questionIndex + 1) / sampleQuestions.length) * 100);

  const optionsHtml = item.options
    .map((opt, idx) => {
      let cls = "quiz-option";
      let statusTag = "";

      if (isQuestionChecked) {
        if (idx === item.answer) {
          cls += " is-correct";
          statusTag = `<span class="quiz-status-tag">✓ Đáp án đúng</span>`;
        } else if (idx === selectedOptionIndex) {
          cls += " is-wrong";
          statusTag = `<span class="quiz-status-tag">✕ Bạn đã chọn</span>`;
        }
      } else if (idx === selectedOptionIndex) {
        cls += " is-selected";
      }

      return `
        <button
          type="button"
          class="${cls}"
          data-opt-idx="${idx}"
          ${isQuestionChecked ? "disabled" : ""}
        >
          <span class="quiz-letter">${OPTION_LETTERS[idx] || idx + 1}</span>
          <span class="quiz-opt-label">${escapeHtml(opt)}</span>
          ${statusTag}
        </button>
      `;
    })
    .join("");

  const isCorrectAnswer = isQuestionChecked && selectedOptionIndex === item.answer;
  const explanationHtml = isQuestionChecked
    ? `
      <div class="explanation-box" role="status">
        <div style="font-weight:800;margin-bottom:4px;">
          ${isCorrectAnswer ? "✓ Chính xác!" : "✕ Chưa chính xác — Giải thích chi tiết:"}
        </div>
        <div>${escapeHtml(item.explanation)}</div>
      </div>
    `
    : "";

  root.innerHTML = `
    <div class="card preview-quiz-card">
      <div class="preview-stage-top">
        <div class="flex items-center gap-2" style="flex-wrap:wrap;">
          <span class="badge badge-teal">CÂU ${questionIndex + 1} / ${sampleQuestions.length}</span>
          <span class="badge badge-info">CEFR ${escapeHtml(item.level)}</span>
          <span class="text-caption">${escapeHtml(item.quizTitle)}</span>
        </div>
        <span class="badge badge-amber">Điểm hiện tại: ${quizScore} / ${answeredCount}</span>
      </div>

      <div class="preview-progress-track" aria-hidden="true">
        <div class="preview-progress-fill" style="width:${progressPct}%;"></div>
      </div>

      <h2 class="text-h3 preview-quiz-question">
        Câu ${questionIndex + 1}: ${escapeHtml(item.question)}
      </h2>

      <div class="preview-quiz-options" id="preview-quiz-options">
        ${optionsHtml}
      </div>

      ${explanationHtml}

      <div class="preview-quiz-actions">
        ${
          !isQuestionChecked
            ? `<button type="button" class="btn btn-primary" id="btn-quiz-check" ${selectedOptionIndex === null ? "disabled" : ""}>
                Kiểm tra đáp án
              </button>`
            : `<button type="button" class="btn btn-primary" id="btn-quiz-next">
                ${questionIndex === sampleQuestions.length - 1 ? "Xem kết quả tổng kết →" : "Câu tiếp theo →"}
              </button>`
        }
        <button type="button" class="btn btn-ghost" id="btn-quiz-reset-inline">Làm lại từ đầu</button>
      </div>
    </div>
  `;

  document.getElementById("preview-quiz-options")?.addEventListener("click", (e) => {
    if (isQuestionChecked) return;
    const btn = e.target.closest("button[data-opt-idx]");
    if (!btn) return;
    selectedOptionIndex = Number(btn.dataset.optIdx);
    renderQuizView();
  });

  document.getElementById("btn-quiz-check")?.addEventListener("click", () => {
    if (selectedOptionIndex === null || isQuestionChecked) return;
    isQuestionChecked = true;
    answeredCount += 1;
    if (selectedOptionIndex === item.answer) {
      quizScore += 1;
      showToast("Chính xác! +1 điểm", "success");
    } else {
      showToast("Chưa đúng — xem phần giải thích bên dưới nhé!", "error");
    }
    renderQuizView();
  });

  document.getElementById("btn-quiz-next")?.addEventListener("click", () => {
    questionIndex += 1;
    selectedOptionIndex = null;
    isQuestionChecked = false;
    renderQuizView();
  });

  document.getElementById("btn-quiz-reset-inline")?.addEventListener("click", resetQuiz);
}

function resetQuiz() {
  questionIndex = 0;
  selectedOptionIndex = null;
  isQuestionChecked = false;
  quizScore = 0;
  answeredCount = 0;
  renderQuizView();
}

/* ==========================================================================
   Data Loader
   ========================================================================== */
async function loadPreviewData() {
  const fcRoot = document.getElementById("flashcard-preview-root");
  const qzRoot = document.getElementById("quiz-preview-root");
  renderLoading(fcRoot);
  renderLoading(qzRoot);

  try {
    const [flashcards, quizzes] = await Promise.all([
      api.getAll("flashcards"),
      api.getAll("quizzes"),
    ]);

    const activeCards = (Array.isArray(flashcards) ? flashcards : []).filter(
      (c) => c.status !== "archived"
    );
    // Prioritize "accomplish" first to match Figma hero showcase, then 4 more diverse cards
    const sortedCards = [...activeCards].sort((a, b) => {
      if (a.word === "accomplish") return -1;
      if (b.word === "accomplish") return 1;
      return 0;
    });
    sampleCards = sortedCards.slice(0, 5);

    const publishedQuizzes = (Array.isArray(quizzes) ? quizzes : []).filter(
      (q) => q.status !== "archived"
    );
    const extracted = [];
    for (const quiz of publishedQuizzes) {
      if (!Array.isArray(quiz.questions)) continue;
      for (const q of quiz.questions) {
        extracted.push({
          ...q,
          quizTitle: quiz.title,
          level: quiz.level || "B1",
        });
      }
    }
    sampleQuestions = extracted.slice(0, 5);

    renderFlashcardView();
    renderQuizView();
  } catch (err) {
    console.error("Failed to load preview data:", err);
    renderError(fcRoot, loadPreviewData);
    renderError(qzRoot, loadPreviewData);
  }
}

function init() {
  renderPublicHeader({ containerId: "public-header", activePage: "visitor-preview" });

  document.querySelectorAll(".preview-tab[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  if (window.location.hash === "#quiz") {
    switchTab("quiz");
  }

  loadPreviewData();
}

init();
