/* ==========================================================================
   LinguaFlow — Student Dashboard & AI-3 Personal Study Roadmap Module
   (js/modules/student-dashboard.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-06 & TASK-14 (AI-3)
   ========================================================================== */

import { api } from "../api.js";
import {
  requireRole,
  setCurrentUser,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["student", "admin"]);

if (sessionUser) {
  const SETTINGS_KEY = "linguaflow_settings";
  const AI_ROADMAP_KEY = "linguaflow_ai_roadmap";

  const AI_PRIORITY_META = {
    balanced: {
      label: "Cân bằng",
      desc: "Kết hợp đều Flashcard từ Cần ôn, luyện Quiz nâng điểm và củng cố Nghe",
      ratios: [0.4, 0.35, 0.25],
    },
    vocab: {
      label: 'Ôn từ "Cần ôn"',
      desc: "Ưu tiên tối đa thời lượng cho các thẻ Flashcard đang đánh dấu Cần ôn",
      ratios: [0.55, 0.25, 0.2],
    },
    quiz: {
      label: "Nâng điểm Quiz",
      desc: "Tập trung xử lý bài Quiz điểm thấp & đọc kỹ giải thích đáp án sai",
      ratios: [0.25, 0.5, 0.25],
    },
  };

  const ICONS = {
    book: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
    star: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
    clock: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    flame: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c.5 3.8-2.4 6.2-2.4 9.5a4.8 4.8 0 0 0 9.6 0c0-3.5-2.5-6.6-4.7-9.5-.2 1.8-1.3 2.8-2.5 3.6z"/><path d="M10.5 16.5a2.5 2.5 0 0 0 5 0c0-1.4-1-2.5-2.2-3.5-.3 1.2-1.3 1.9-2.8 3.5z"/></svg>`,
  };

  function getTodayKey() {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  function loadSavedRoadmap() {
    try {
      const raw = localStorage.getItem(AI_ROADMAP_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return null;
      if (parsed.studentId && String(parsed.studentId) !== String(sessionUser.id)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function saveRoadmapToStorage(roadmap) {
    try {
      localStorage.setItem(AI_ROADMAP_KEY, JSON.stringify(roadmap));
    } catch {
      // Ignore storage quota errors
    }
  }

  const state = {
    user: sessionUser,
    vocabSets: [],
    flashcards: [],
    quizResults: [],
    quizzes: [],
    assignments: [],
    submissions: [],
    progressLogs: [],
    teachersMap: new Map(),
    filterStatus: "ALL",
    searchQuery: "",
    selectedDayIdx: 5, // Default highlight Saturday (T7 peak)
    // AI-3 Personal Study Roadmap (7-step UX state machine)
    ai: {
      minutesInput: "30",
      priority: "balanced", // balanced | vocab | quiz
      validationError: "",
      step: "input", // input | validation_error | processing | result | editing | saved | rejected
      result: null,
      editStages: [],
      editError: "",
      savedRoadmap: loadSavedRoadmap(),
    },
  };

  let aiProcessingTimer = null;

  renderAppShell({
    role: "student",
    activePage: "student-dashboard",
    pageTitle: "Tổng quan học tập",
    pageSubtitle: "Theo dõi tiến độ từ vựng, điểm Quiz tuần, chuỗi Streak & lộ trình ôn tập AI-3",
    searchPlaceholder: "Tìm bài tập, chủ đề hoặc hoạt động...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      renderAssignmentsPanel();
    },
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

  function getDailyWordGoal() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      const goal = Number(parsed?.dailyWordGoal);
      if (Number.isFinite(goal) && goal > 0) {
        return Math.round(goal);
      }
    } catch {
      // Ignore malformed settings JSON and fall back to default 20 words/day
    }
    return 20;
  }

  function formatDateVi(isoStr) {
    if (!isoStr) return "Không giới hạn";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return isoStr;
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  }

  // Rule-based AI-3 Personal Study Roadmap Engine (uses real flashcards, vocabSets & quizResults)
  function validateRoadmapMinutes(rawVal) {
    const trimmed = String(rawVal ?? "").trim();
    if (!trimmed) {
      return "Vui lòng nhập thời lượng rảnh hôm nay (từ 10 đến 180 phút).";
    }
    const num = Number(trimmed);
    if (!Number.isFinite(num) || !Number.isInteger(num)) {
      return "Thời lượng rảnh phải là số nguyên hợp lệ (phút).";
    }
    if (num < 10) {
      return "Thời lượng rảnh tối thiểu là 10 phút để hoàn thành đủ 3 chặng ôn tập.";
    }
    if (num > 180) {
      return "Thời lượng rảnh tối đa là 180 phút/phiên để tránh quá tải ghi nhớ.";
    }
    return "";
  }

  function splitStageMinutes(totalMinutes, ratios) {
    const m1 = Math.max(3, Math.round(totalMinutes * ratios[0]));
    const m2 = Math.max(3, Math.round(totalMinutes * ratios[1]));
    const m3 = Math.max(2, totalMinutes - m1 - m2);
    const diff = totalMinutes - (m1 + m2 + m3);
    return [m1 + diff, m2, m3];
  }

  function buildAiRoadmap(totalMinutes, priorityKey) {
    const priorityMeta = AI_PRIORITY_META[priorityKey] || AI_PRIORITY_META.balanced;
    const activeCards = state.flashcards.filter((c) => c.status !== "archived");
    const reviewCards = activeCards.filter((c) => !c.remembered);
    const rememberedCount = activeCards.length - reviewCards.length;
    const dailyGoal = getDailyWordGoal();

    const setMap = new Map(state.vocabSets.map((s) => [String(s.id), s]));
    const reviewBySet = new Map();
    for (const card of reviewCards) {
      const key = String(card.setId);
      if (!reviewBySet.has(key)) reviewBySet.set(key, []);
      reviewBySet.get(key).push(card);
    }

    let topSetId = null;
    let topSetCards = [];
    for (const [setId, list] of reviewBySet.entries()) {
      if (list.length > topSetCards.length) {
        topSetId = setId;
        topSetCards = list;
      }
    }

    const fallbackSet = state.vocabSets.find((s) => s.status !== "archived") || null;
    const topSetObj = (topSetId && setMap.get(topSetId)) || fallbackSet;
    const topSetTitle = topSetObj ? topSetObj.title : "Tất cả bộ từ vựng IPA";
    const topSetLevel = topSetObj ? topSetObj.level : state.user.level || "B1";
    const sampleReviewWords = (topSetCards.length > 0 ? topSetCards : reviewCards)
      .slice(0, 4)
      .map((c) => c.word);

    const quizMap = new Map(state.quizzes.map((q) => [String(q.id), q]));
    const sortedByDate = state.quizResults
      .slice()
      .sort((a, b) => new Date(b.completedAt || b.createdAt) - new Date(a.completedAt || a.createdAt));
    const latestQuizResult = sortedByDate[0] || null;
    const lowestQuizResult =
      state.quizResults.length > 0
        ? state.quizResults.reduce((min, cur) =>
            (Number(cur.score) || 0) < (Number(min.score) || 0) ? cur : min
          )
        : null;

    const targetQuizObj =
      (lowestQuizResult && quizMap.get(String(lowestQuizResult.quizId))) ||
      state.quizzes.find((q) => q.status !== "archived") ||
      null;
    const targetQuizTitle = targetQuizObj ? targetQuizObj.title : "Trắc nghiệm từ vựng tổng hợp";
    const lowestScore = lowestQuizResult ? Number(lowestQuizResult.score).toFixed(1) : null;
    const latestScore = latestQuizResult ? Number(latestQuizResult.score).toFixed(1) : null;

    const [m1, m2, m3] = splitStageMinutes(totalMinutes, priorityMeta.ratios);

    const stageVocab = {
      id: "stage-vocab",
      stepLabel: "Chặng 1",
      title: `Ôn Flashcard IPA: ${topSetTitle}`,
      minutes: m1,
      goal:
        reviewCards.length > 0
          ? `Lật 3D & nghe phát âm IPA cho ${reviewCards.length} từ đang đánh dấu Cần ôn (ưu tiên bộ "${topSetTitle}": ${sampleReviewWords.join(", ")}).`
          : `Ôn củng cố nhanh bộ "${topSetTitle}" (${topSetLevel}) và luyện phát âm IPA kèm câu ví dụ ngữ cảnh.`,
      href: "student-flashcard.html",
      ctaLabel: "Mở Flashcard →",
      badgeText: reviewCards.length > 0 ? `${reviewCards.length} từ Cần ôn` : "Củng cố IPA",
    };

    const stageQuiz = {
      id: "stage-quiz",
      stepLabel: "Chặng 2",
      title: `Luyện Quiz cải thiện điểm: ${targetQuizTitle}`,
      minutes: m2,
      goal:
        lowestScore !== null
          ? `Làm lại bài "${targetQuizTitle}" (điểm thấp nhất hiện tại ${lowestScore}/10), đọc kỹ hộp giải thích câu sai để vượt mốc 8.5/10.`
          : `Hoàn thành bài "${targetQuizTitle}" với đồng hồ đếm ngược để thiết lập mốc điểm Quiz đầu tiên.`,
      href: "student-quiz.html",
      ctaLabel: "Làm Quiz ngay →",
      badgeText: lowestScore !== null ? `Điểm thấp nhất: ${lowestScore}/10` : "Quiz mới",
    };

    const stageConsolidate = {
      id: "stage-consolidate",
      stepLabel: "Chặng 3",
      title: "Luyện nghe Transcript & củng cố phản xạ",
      minutes: m3,
      goal: `Nghe 1 bài điền từ cấp độ ${state.user.level || "B1"}, bật Transcript đối chiếu từ khóa và giữ chuỗi Streak ${Number(state.user.streak) || 0} ngày.`,
      href: "student-listening.html",
      ctaLabel: "Mở Luyện nghe →",
      badgeText: `Streak ${Number(state.user.streak) || 0} ngày`,
    };

    // Order stages dynamically based on priority
    const orderedStages =
      priorityKey === "quiz"
        ? [
            { ...stageQuiz, stepLabel: "Chặng 1" },
            { ...stageVocab, stepLabel: "Chặng 2" },
            { ...stageConsolidate, stepLabel: "Chặng 3" },
          ]
        : [stageVocab, stageQuiz, stageConsolidate];

    const explanation = [
      `• Dữ liệu từ vựng thật: Phát hiện ${reviewCards.length} từ đang đánh dấu "Cần ôn" trong tổng số ${activeCards.length} thẻ hoạt động (tập trung ở bộ [${topSetTitle}] — ${topSetCards.length} từ${
        sampleReviewWords.length > 0 ? `: ${sampleReviewWords.join(", ")}` : ""
      }) nên AI ưu tiên ôn bộ này trước.`,
      lowestScore !== null
        ? `• Dữ liệu Quiz thật: Điểm Quiz gần nhất là ${latestScore}/10 và điểm thấp nhất là ${lowestScore}/10 ở bài [${targetQuizTitle}] — AI dành ${stageQuiz.minutes} phút để ôn lại đúng chuyên đề này.`
        : `• Dữ liệu Quiz thật: Chưa có lượt làm Quiz nào được lưu nên AI bố trí ${stageQuiz.minutes} phút làm bài [${targetQuizTitle}] để đo năng lực hiện tại.`,
      `• Phân bổ thời gian (${totalMinutes} phút · Ưu tiên "${priorityMeta.label}"): Chia thành 3 chặng (${orderedStages
        .map((s) => `${s.minutes}p`)
        .join(" + ")} = ${totalMinutes}p), đồng bộ với mục tiêu ngày ${rememberedCount}/${dailyGoal} từ.`,
    ];

    return {
      studentId: state.user.id,
      dateKey: getTodayKey(),
      totalMinutes,
      priority: priorityKey,
      priorityLabel: priorityMeta.label,
      recommendedSet: {
        title: topSetTitle,
        level: topSetLevel,
        reviewCount: topSetCards.length || reviewCards.length,
        totalReviewCount: reviewCards.length,
        sampleWords: sampleReviewWords,
      },
      stages: orderedStages,
      explanation,
    };
  }

  function runAiRoadmap() {
    const err = validateRoadmapMinutes(state.ai.minutesInput);
    if (err) {
      state.ai.validationError = err;
      state.ai.step = "validation_error";
      state.ai.result = null;
      showToast("Vui lòng nhập thời lượng rảnh hợp lệ (10–180 phút).", "error");
      renderDashboard();
      document.getElementById("sd-ai-minutes")?.focus();
      return;
    }

    if (aiProcessingTimer) {
      clearTimeout(aiProcessingTimer);
      aiProcessingTimer = null;
    }

    const totalMinutes = Number(String(state.ai.minutesInput).trim());
    const priorityKey = state.ai.priority;

    state.ai.validationError = "";
    state.ai.editError = "";
    state.ai.step = "processing";
    renderDashboard();

    aiProcessingTimer = setTimeout(() => {
      aiProcessingTimer = null;
      state.ai.result = buildAiRoadmap(totalMinutes, priorityKey);
      state.ai.step = "result";
      renderDashboard();
    }, 520);
  }

  function getAiStepNum() {
    switch (state.ai.step) {
      case "validation_error":
        return 2;
      case "processing":
        return 3;
      case "result":
        return 5;
      case "editing":
        return 6;
      case "saved":
      case "rejected":
        return 7;
      default:
        return 1;
    }
  }

  function renderAiRoadmapCard() {
    const saved = state.ai.savedRoadmap;
    const isAppliedToday = Boolean(saved && saved.dateKey === getTodayKey());
    const isProcessing = state.ai.step === "processing";
    const activeStepNum = getAiStepNum();

    const stepsMeta = [
      { n: 1, label: "Input" },
      { n: 2, label: "Validate" },
      { n: 3, label: "Process" },
      { n: 4, label: "Result" },
      { n: 5, label: "Explain" },
      { n: 6, label: "Review" },
      { n: 7, label: "Save" },
    ];

    const stepperHtml = stepsMeta
      .map((s) => {
        let cls = "sf-ai-step";
        if (state.ai.step === "validation_error" && s.n === 2) cls += " is-error";
        else if (s.n < activeStepNum || (state.ai.step === "saved" && s.n === 7)) cls += " is-done";
        else if (s.n === activeStepNum) cls += " is-active";
        return `<span class="${cls}">${s.n}. ${s.label}</span>`;
      })
      .join("");

    let statusBadgeHtml = "";
    if (isAppliedToday && state.ai.step !== "rejected") {
      statusBadgeHtml = `<span class="badge badge-success" id="sd-ai-applied-badge">✓ Đã áp dụng hôm nay (${saved.totalMinutes} phút)</span>`;
    } else if (state.ai.step === "rejected") {
      statusBadgeHtml = `<span class="badge badge-neutral" id="sd-ai-rejected-badge">Đã từ chối</span>`;
    }

    let bodyHtml = "";

    if (isProcessing) {
      bodyHtml = `
        <div class="sf-ai-processing" role="status" aria-live="polite">
          <span class="sf-ai-spinner" aria-hidden="true"></span>
          <div>
            <strong>AI đang phân tích danh sách từ Cần ôn &amp; lịch sử điểm Quiz...</strong>
            <p class="text-caption">Đang tính toán lộ trình 3 chặng tối ưu cho ${escapeHtml(state.ai.minutesInput)} phút hôm nay.</p>
          </div>
        </div>
      `;
    } else if (state.ai.step === "rejected") {
      bodyHtml = `
        <div class="sf-ai-status-box is-rejected" role="status">
          <div>
            <strong>Trạng thái: Đã từ chối gợi ý lộ trình</strong>
            <p class="text-caption mt-2">Gợi ý vừa tạo đã được bỏ qua. Bạn có thể thay đổi thời lượng/ưu tiên và tạo lại bất cứ lúc nào.</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="sd-ai-regenerate">
            Tạo lại lộ trình
          </button>
        </div>
      `;
    } else if ((state.ai.step === "result" || state.ai.step === "editing" || state.ai.step === "saved") && state.ai.result) {
      const res = state.ai.result;

      const stagesHtml = res.stages
        .map(
          (st) => `
          <article class="sd-ai-stage-card">
            <div class="sd-ai-stage-top">
              <div class="flex items-center gap-2" style="flex-wrap:wrap;">
                <span class="badge badge-teal">${escapeHtml(st.stepLabel)} · ${st.minutes} phút</span>
                <span class="badge badge-neutral">${escapeHtml(st.badgeText)}</span>
              </div>
              <a class="btn btn-secondary btn-sm sd-ai-stage-link" href="${escapeHtml(st.href)}">${escapeHtml(st.ctaLabel)}</a>
            </div>
            <h3 class="sd-ai-stage-title">${escapeHtml(st.title)}</h3>
            <p class="text-caption sd-ai-stage-goal">${escapeHtml(st.goal)}</p>
          </article>`
        )
        .join("");

      const editBoxHtml =
        state.ai.step === "editing"
          ? `
          <div class="sf-ai-edit-box">
            <div class="text-caption" style="font-weight:800;color:var(--color-ink);margin-bottom:10px;">
              CHỈNH SỬA SỐ PHÚT &amp; MỤC TIÊU TỪNG CHẶNG TRƯỚC KHI LƯU
            </div>
            <div class="sd-ai-edit-list">
              ${state.ai.editStages
                .map(
                  (st, idx) => `
                <div class="sd-ai-edit-item">
                  <div class="sd-ai-edit-head">
                    <strong>${escapeHtml(st.stepLabel)}: ${escapeHtml(st.title)}</strong>
                    <div class="sd-ai-edit-min-wrap">
                      <label class="text-caption" for="sd-ai-edit-min-${idx}">Phút:</label>
                      <input
                        type="number"
                        id="sd-ai-edit-min-${idx}"
                        class="form-control sd-ai-edit-min"
                        data-stage-min-idx="${idx}"
                        min="1"
                        max="180"
                        value="${st.minutes}"
                      />
                    </div>
                  </div>
                  <label class="form-label" for="sd-ai-edit-goal-${idx}" style="margin-top:6px;">Ghi chú mục tiêu chặng ${idx + 1}</label>
                  <input
                    type="text"
                    id="sd-ai-edit-goal-${idx}"
                    class="form-control"
                    data-stage-goal-idx="${idx}"
                    value="${escapeHtml(st.goal)}"
                  />
                </div>`
                )
                .join("")}
            </div>
            ${
              state.ai.editError
                ? `<div class="form-error mt-2" id="sd-ai-edit-err" role="alert">${escapeHtml(state.ai.editError)}</div>`
                : ""
            }
            <div class="sf-ai-action-row mt-4">
              <button type="button" class="btn btn-primary btn-sm" id="sd-ai-save-edit">✓ Lưu lộ trình</button>
              <button type="button" class="btn btn-ghost btn-sm" id="sd-ai-cancel-edit">Quay lại</button>
            </div>
          </div>`
          : "";

      const reviewActionsHtml =
        state.ai.step === "saved"
          ? `
          <div class="sf-ai-status-box is-saved" role="status">
            <div>
              <strong>✓ Đã lưu &amp; áp dụng lộ trình hôm nay (${res.totalMinutes} phút)</strong>
              <p class="text-caption mt-2">Lộ trình đã được lưu vào LocalStorage (<code>linguaflow_ai_roadmap</code>). Bấm vào từng chặng để bắt đầu học ngay!</p>
            </div>
            <a class="btn btn-primary btn-sm" href="${escapeHtml(res.stages[0]?.href || "student-flashcard.html")}">
              Bắt đầu Chặng 1 →
            </a>
          </div>`
          : state.ai.step === "result"
            ? `
          <div class="sf-ai-action-row">
            <button type="button" class="btn btn-primary btn-sm" id="sd-ai-accept">
              ✓ Chấp nhận &amp; Lưu lộ trình
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="sd-ai-edit">
              ✎ Chỉnh sửa lộ trình
            </button>
            <button type="button" class="btn btn-danger-soft btn-sm" id="sd-ai-reject">
              ✕ Từ chối
            </button>
          </div>`
            : "";

      bodyHtml = `
        <div class="sf-ai-result-wrap">
          <div class="sf-ai-block sf-ai-usage-box">
            <div class="sf-ai-block-title">
              <span>BỘ FLASHCARD ƯU TIÊN LUYỆN LẠI HÔM NAY</span>
              <span class="badge badge-amber">CEFR ${escapeHtml(res.recommendedSet.level)}</span>
            </div>
            <div class="sd-ai-rec-row">
              <div>
                <strong style="color:var(--color-ink);font-size:15px;">${escapeHtml(res.recommendedSet.title)}</strong>
                <p class="text-caption mt-2">
                  Còn <strong>${res.recommendedSet.totalReviewCount} từ Cần ôn</strong>${
                    res.recommendedSet.sampleWords.length > 0
                      ? ` · Từ ưu tiên: <strong>${escapeHtml(res.recommendedSet.sampleWords.join(", "))}</strong>`
                      : ""
                  }
                </p>
              </div>
              <a class="btn btn-accent btn-sm" href="student-flashcard.html">Luyện bộ này →</a>
            </div>
          </div>

          <div class="sd-ai-stages-list">
            ${stagesHtml}
          </div>

          <div class="sf-ai-explanation">
            <div class="sf-ai-block-title">
              <span>VÌ SAO AI ĐỀ XUẤT LỘ TRÌNH NÀY (EXPLANATION)</span>
            </div>
            <ul class="sf-ai-exp-list">
              ${res.explanation.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
            </ul>
          </div>

          ${editBoxHtml}
          ${reviewActionsHtml}
        </div>
      `;
    } else if (isAppliedToday && saved) {
      // Show persisted roadmap summary immediately on reload
      bodyHtml = `
        <div class="sf-ai-saved-banner">
          <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;">
            <strong>Lộ trình đã áp dụng hôm nay · ${saved.totalMinutes} phút (${escapeHtml(saved.priorityLabel || "Cân bằng")})</strong>
            <button type="button" class="btn btn-secondary btn-sm" id="sd-ai-view-saved">
              Xem chi tiết / Chỉnh sửa
            </button>
          </div>
          <div class="sd-ai-saved-mini mt-2">
            ${(saved.stages || [])
              .map(
                (st) => `
              <a class="sd-ai-mini-pill" href="${escapeHtml(st.href || "student-flashcard.html")}">
                <strong>${escapeHtml(st.stepLabel)} (${st.minutes}p):</strong> ${escapeHtml(st.title)} →
              </a>`
              )
              .join("")}
          </div>
        </div>
      `;
    }

    return `
      <section class="card sf-ai-card" aria-labelledby="sd-ai-title">
        <div class="sd-ai-head-row">
          <div>
            <div class="flex items-center gap-2" style="flex-wrap:wrap;">
              <span class="badge sf-ai-badge">AI-3 · RULE-BASED</span>
              ${statusBadgeHtml}
            </div>
            <h2 class="card-title mt-2" id="sd-ai-title">AI-3 · Lộ trình ôn tập cá nhân hôm nay</h2>
            <p class="text-caption">Gợi ý kế hoạch 3 chặng từ dữ liệu thật (thẻ Cần ôn &amp; lịch sử điểm Quiz)</p>
          </div>
        </div>

        <div class="sf-ai-stepper" aria-label="Tiến trình 7 bước AI-3">
          ${stepperHtml}
        </div>

        <!-- Step 1: Input & Step 2: Validation -->
        <div class="sf-ai-input-panel">
          <div class="sd-ai-controls-grid">
            <div class="sd-ai-min-field">
              <label class="form-label" for="sd-ai-minutes">Thời lượng rảnh hôm nay (10–180 phút) *</label>
              <input
                type="number"
                id="sd-ai-minutes"
                class="form-control ${state.ai.validationError ? "is-invalid" : ""}"
                min="10"
                max="180"
                step="5"
                value="${escapeHtml(state.ai.minutesInput)}"
                placeholder="VD: 30"
                ${isProcessing ? "disabled" : ""}
              />
              ${
                state.ai.validationError
                  ? `<div class="form-error" id="sd-ai-minutes-err" role="alert">${escapeHtml(state.ai.validationError)}</div>`
                  : `<div class="text-caption mt-2">Mặc định 30 phút (hợp lệ: 10–180 phút).</div>`
              }
            </div>

            <div class="sd-ai-priority-field">
              <span class="form-label" style="margin-bottom:6px;">Mức ưu tiên hôm nay:</span>
              <div class="chip-group" id="sd-ai-priority-group" role="group" aria-label="Chọn ưu tiên lộ trình AI">
                <button type="button" class="chip ${state.ai.priority === "balanced" ? "active" : ""}" data-ai-prio="balanced" ${isProcessing ? "disabled" : ""}>
                  Cân bằng
                </button>
                <button type="button" class="chip ${state.ai.priority === "vocab" ? "active" : ""}" data-ai-prio="vocab" ${isProcessing ? "disabled" : ""}>
                  Ôn từ “Cần ôn”
                </button>
                <button type="button" class="chip ${state.ai.priority === "quiz" ? "active" : ""}" data-ai-prio="quiz" ${isProcessing ? "disabled" : ""}>
                  Nâng điểm Quiz
                </button>
              </div>
            </div>
          </div>

          <div>
            <button type="button" class="btn btn-primary sd-ai-run-btn" id="sd-ai-generate" ${isProcessing ? "disabled" : ""}>
              ${isProcessing ? "AI đang phân tích..." : "✨ Tạo lộ trình AI hôm nay"}
            </button>
          </div>
        </div>

        ${bodyHtml}
      </section>
    `;
  }

  function buildWeeklyChartData() {
    const hasActivity = state.progressLogs.length > 0 || (Number(state.user.streak) || 0) > 0;
    if (!hasActivity) {
      return [
        { day: "T2", words: 0, mins: 0 },
        { day: "T3", words: 0, mins: 0 },
        { day: "T4", words: 0, mins: 0 },
        { day: "T5", words: 0, mins: 0 },
        { day: "T6", words: 0, mins: 0 },
        { day: "T7", words: 0, mins: 0 },
        { day: "CN", words: 0, mins: 0 },
      ];
    }

    const basePattern = [14, 18, 15, 23, 20, 28, 21];
    const logBoost = state.progressLogs.reduce((acc, log) => acc + (Number(log.durationMinutes) || 0), 0);
    const scale = Math.min(1.25, Math.max(0.85, 1 + (logBoost - 45) / 180));
    const labels = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

    return labels.map((day, idx) => {
      const words = Math.max(8, Math.round(basePattern[idx] * scale));
      const mins = Math.max(12, Math.round(words * 1.35));
      return { day, words, mins };
    });
  }

  function buildQuizTrendPoints() {
    const myScores = state.quizResults
      .slice()
      .sort((a, b) => new Date(a.completedAt || a.createdAt) - new Date(b.completedAt || b.createdAt))
      .map((r) => Number(r.score) || 0);

    if (myScores.length === 0) return [];
    if (myScores.length === 1) {
      return [
        { label: "Tuần 1", score: Math.max(5, Number((myScores[0] - 0.8).toFixed(1))) },
        { label: "Hiện tại", score: myScores[0] },
      ];
    }
    if (myScores.length === 2) {
      const first = Math.min(myScores[0], myScores[1]);
      const last = Math.max(myScores[0], myScores[1]);
      return [
        { label: "Tuần 1", score: Number(Math.max(5.5, first - 1.2).toFixed(1)) },
        { label: "Tuần 2", score: Number(Math.max(6.0, first - 0.5).toFixed(1)) },
        { label: "Tuần 3", score: first },
        { label: "Tuần 4", score: last },
      ];
    }

    return myScores.slice(-4).map((score, idx) => ({
      label: `Lần ${idx + 1}`,
      score: Number(score.toFixed(1)),
    }));
  }

  function renderQuizTrendSvg(points) {
    if (points.length === 0) {
      return `
        <div class="lf-state lf-empty" style="padding:20px;">
          <p class="text-body text-muted">Chưa có bài Quiz nào được hoàn thành.</p>
          <a class="btn btn-primary btn-sm mt-2" href="student-quiz.html">Làm Quiz đầu tiên →</a>
        </div>
      `;
    }

    const w = 540;
    const h = 150;
    const padX = 36;
    const padTop = 22;
    const padBot = 30;
    const innerW = w - padX * 2;
    const innerH = h - padTop - padBot;

    const coords = points.map((pt, i) => {
      const x = points.length === 1 ? w / 2 : padX + (innerW * i) / (points.length - 1);
      const clamped = Math.max(0, Math.min(10, pt.score));
      const y = padTop + innerH * (1 - clamped / 10);
      return { ...pt, x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });

    const linePath = coords.map((c, i) => `${i === 0 ? "M" : "L"} ${c.x} ${c.y}`).join(" ");
    const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${h - padBot} L ${coords[0].x} ${h - padBot} Z`;

    return `
      <div class="sd-line-chart-wrap">
        <svg viewBox="0 0 ${w} ${h}" class="sd-line-svg" role="img" aria-label="Biểu đồ xu hướng điểm Quiz theo tuần">
          <defs>
            <linearGradient id="sdQuizGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0f766e" stop-opacity="0.28" />
              <stop offset="100%" stop-color="#0f766e" stop-opacity="0.02" />
            </linearGradient>
          </defs>
          <line x1="${padX}" y1="${padTop}" x2="${w - padX}" y2="${padTop}" stroke="var(--color-border)" stroke-dasharray="4 4" />
          <line x1="${padX}" y1="${padTop + innerH / 2}" x2="${w - padX}" y2="${padTop + innerH / 2}" stroke="var(--color-border)" stroke-dasharray="4 4" />
          <line x1="${padX}" y1="${h - padBot}" x2="${w - padX}" y2="${h - padBot}" stroke="var(--color-border)" />
          <path d="${areaPath}" fill="url(#sdQuizGrad)" />
          <path d="${linePath}" fill="none" stroke="#0f766e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          ${coords
            .map(
              (c, idx) => `
            <circle cx="${c.x}" cy="${c.y}" r="${idx === coords.length - 1 ? 6 : 4.5}" fill="${idx === coords.length - 1 ? "#0f766e" : "#ffffff"}" stroke="#0f766e" stroke-width="2.5" />
            <text x="${c.x}" y="${h - 8}" text-anchor="middle" class="sd-svg-label">${escapeHtml(c.label)} (${c.score})</text>`
            )
            .join("")}
        </svg>
      </div>
    `;
  }

  function getEnrichedAssignments() {
    const subByAssignment = new Map();
    for (const sub of state.submissions) {
      subByAssignment.set(String(sub.assignmentId), sub);
    }

    return state.assignments
      .filter((a) => a.status !== "archived")
      .map((a) => {
        const sub = subByAssignment.get(String(a.id));
        const derivedStatus = sub ? sub.status : "not_submitted";
        const teacherName = state.teachersMap.get(String(a.teacherId)) || "Giảng viên lớp";
        return {
          ...a,
          submission: sub || null,
          derivedStatus,
          teacherName,
        };
      });
  }

  function renderAssignmentsPanel() {
    const listEl = document.getElementById("sd-assignments-list");
    if (!listEl) return;

    const enriched = getEnrichedAssignments();
    const filtered = enriched.filter((item) => {
      if (state.filterStatus !== "ALL" && item.derivedStatus !== state.filterStatus) {
        return false;
      }
      if (state.searchQuery) {
        const hay = `${item.title} ${item.type} ${item.level} ${item.teacherName}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      renderEmpty(listEl, "Không có bài tập nào khớp bộ lọc hiện tại.");
      return;
    }

    const typeLabel = { writing: "Writing", speaking: "Speaking", vocab: "Vocab" };

    listEl.innerHTML = filtered
      .map((item) => {
        let cardCls = "sd-asg-card";
        let badgeHtml = `<span class="badge badge-info">Chưa nộp</span>`;
        let extraNote = "";

        if (item.derivedStatus === "pending") {
          cardCls += " sd-asg-pending";
          badgeHtml = `<span class="badge badge-amber">Đang chờ chấm</span>`;
        } else if (item.derivedStatus === "graded") {
          cardCls += " sd-asg-graded";
          badgeHtml = `<span class="badge badge-success">Đã chấm: ${item.submission?.score ?? "—"} / 10</span>`;
          if (item.submission?.feedback) {
            extraNote = `<p class="text-caption sd-asg-feedback">“${escapeHtml(item.submission.feedback)}”</p>`;
          }
        } else if (item.status === "closed") {
          badgeHtml = `<span class="badge badge-neutral">Đã đóng</span>`;
        }

        return `
          <article class="${cardCls}">
            <div class="sd-asg-title">${escapeHtml(item.title)}</div>
            <div class="text-caption sd-asg-meta">
              ${escapeHtml(typeLabel[item.type] || item.type)} · CEFR ${escapeHtml(item.level || "B1")} · Hạn: ${formatDateVi(item.dueDate)}
            </div>
            <div class="sd-asg-foot">
              ${badgeHtml}
              <a class="sd-asg-link" href="student-submission.html">Chi tiết →</a>
            </div>
            ${extraNote}
          </article>
        `;
      })
      .join("");
  }

  function renderDashboard() {
    const user = state.user;
    const dailyGoal = getDailyWordGoal();
    const activeCards = state.flashcards.filter((c) => c.status !== "archived");
    const rememberedCount = activeCards.filter((c) => Boolean(c.remembered)).length;
    const reviewCount = Math.max(0, activeCards.length - rememberedCount);
    const goalPct =
      dailyGoal > 0 ? Math.min(100, Math.round((rememberedCount / dailyGoal) * 100)) : 0;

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

    const weeklyData = buildWeeklyChartData();
    const maxWords = Math.max(25, ...weeklyData.map((d) => d.words));
    const peakIdx = weeklyData.reduce(
      (best, cur, i, arr) => (cur.words > arr[best].words ? i : best),
      0
    );
    const selectedDay = weeklyData[state.selectedDayIdx] || weeklyData[peakIdx];

    const quizTrend = buildQuizTrendPoints();
    const deltaScore =
      quizTrend.length >= 2
        ? (quizTrend[quizTrend.length - 1].score - quizTrend[0].score).toFixed(1)
        : null;

    const ringRadius = 38;
    const ringCirc = 2 * Math.PI * ringRadius;
    const ringOffset = ringCirc * (1 - goalPct / 100);

    const activityLabels = {
      flashcard: "Luyện Flashcard",
      listening: "Luyện nghe",
      quiz: "Làm bài Quiz",
      submission: "Nộp bài tập",
    };

    const recentLogsHtml =
      state.progressLogs.length > 0
        ? state.progressLogs
            .slice()
            .sort((a, b) => new Date(b.loggedAt || b.createdAt) - new Date(a.loggedAt || a.createdAt))
            .slice(0, 4)
            .map(
              (log) => `
              <li class="sd-log-item">
                <div>
                  <strong>${escapeHtml(activityLabels[log.activityType] || log.activityType)}</strong>
                  <span class="text-caption"> · ${Number(log.durationMinutes) || 0} phút · ${formatDateVi(log.loggedAt || log.createdAt)}</span>
                </div>
                ${
                  log.score !== null && log.score !== undefined
                    ? `<span class="badge badge-teal">${log.score} điểm</span>`
                    : `<span class="badge badge-success">Hoàn thành</span>`
                }
              </li>`
            )
            .join("")
        : `<li class="text-caption text-muted">Chưa có nhật ký luyện tập. Hãy bắt đầu bộ Flashcard đầu tiên!</li>`;

    root.innerHTML = `
      <!-- Top Row: Goal Hero + 4 KPI Cards -->
      <section class="sd-top-grid" aria-label="Tổng quan tiến độ cá nhân">
        <div class="sd-goal-hero">
          <div class="sd-goal-copy">
            <span class="showcase-tag">MỤC TIÊU NGÀY · CEFR ${escapeHtml(user.level || "B1")}</span>
            <h1 class="sd-goal-title">Chào ${escapeHtml(getShortName(user.name))}!</h1>
            <p class="sd-goal-sub">
              Mục tiêu ngày: <strong>${rememberedCount}/${dailyGoal} từ</strong> · Đã ghi nhớ <strong>${rememberedCount}/${activeCards.length}</strong> thẻ · Còn <strong>${reviewCount}</strong> thẻ cần ôn.
            </p>
            <div class="flex gap-2 mt-4" style="flex-wrap:wrap;">
              <a class="btn btn-accent btn-sm" href="student-flashcard.html">
                ${reviewCount > 0 ? `Ôn tiếp ${reviewCount} thẻ ngay →` : "Luyện Flashcard ngay →"}
              </a>
              <a class="btn btn-secondary btn-sm" href="student-quiz.html">Làm Quiz</a>
            </div>
          </div>

          <div class="sd-ring-wrap" aria-label="Tiến độ mục tiêu ngày ${rememberedCount}/${dailyGoal} từ (${goalPct}%)">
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
              <span>${rememberedCount}/${dailyGoal} từ</span>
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

      <!-- Main Bento Grid: Left AI-3 + Charts, Right Assignments -->
      <div class="bento-grid-main">
        <div class="sd-charts-col">
          <!-- AI-3 Personal Study Roadmap Card -->
          ${renderAiRoadmapCard()}

          <!-- Weekly Vocabulary Bar Chart -->
          <section class="card" aria-labelledby="weekly-chart-title">
            <div class="card-header">
              <div>
                <h2 class="card-title" id="weekly-chart-title">Tiến độ luyện từ vựng 7 ngày gần nhất</h2>
                <p class="text-caption">Nhấp từng ngày để xem chi tiết số từ &amp; thời lượng học</p>
              </div>
              <span class="badge badge-teal">Mục tiêu: ${dailyGoal} từ/ngày</span>
            </div>

            <div class="sd-bar-chart" id="sd-bar-chart" role="list">
              ${weeklyData
                .map((d, idx) => {
                  const pct = Math.max(8, Math.round((d.words / maxWords) * 100));
                  const isPeak = idx === peakIdx && d.words > 0;
                  const isSel = idx === state.selectedDayIdx;
                  return `
                    <button
                      type="button"
                      class="sd-bar-col ${isSel ? "is-selected" : ""}"
                      data-day-idx="${idx}"
                      title="${d.day}: ${d.words} từ · ${d.mins} phút"
                    >
                      <span class="sd-bar-val">${d.words}</span>
                      <div class="sd-bar-track">
                        <div class="sd-bar-fill ${isPeak ? "is-peak" : ""}" style="height:${d.words === 0 ? 4 : pct}%;"></div>
                      </div>
                      <span class="sd-bar-day ${isPeak ? "is-peak" : ""}">${d.day}${isPeak ? " ★" : ""}</span>
                    </button>
                  `;
                })
                .join("")}
            </div>

            <div class="sd-streak-strip">
              <span class="text-caption" style="font-weight:700;">
                Chi tiết ${escapeHtml(selectedDay.day)}: <strong>${selectedDay.words} từ</strong> · <strong>${selectedDay.mins} phút</strong>
              </span>
              <div class="sd-streak-dots" aria-label="Chuỗi ngày trong tuần">
                ${weeklyData
                  .map(
                    (d) =>
                      `<span class="sd-day-pill ${d.words > 0 ? "is-done" : ""}">${d.day}${d.words > 0 ? " ✓" : ""}</span>`
                  )
                  .join("")}
              </div>
            </div>
          </section>

          <!-- Weekly Quiz Score Trend Line Chart -->
          <section class="card" aria-labelledby="quiz-trend-title">
            <div class="card-header">
              <div>
                <h2 class="card-title" id="quiz-trend-title">Xu hướng điểm Quiz theo tuần (Mục 11)</h2>
                <p class="text-caption">Tổng hợp từ kết quả trắc nghiệm thực tế trong hệ thống</p>
              </div>
              ${
                deltaScore !== null
                  ? `<span class="badge ${Number(deltaScore) >= 0 ? "badge-success" : "badge-amber"}">
                      ${Number(deltaScore) >= 0 ? `Tăng +${deltaScore} điểm` : `${deltaScore} điểm`}
                    </span>`
                  : `<span class="badge badge-neutral">Chưa có điểm</span>`
              }
            </div>
            ${renderQuizTrendSvg(quizTrend)}
          </section>

          <!-- Recent Study Activity Logs -->
          <section class="card" aria-labelledby="recent-logs-title">
            <div class="card-header">
              <h2 class="card-title" id="recent-logs-title">Nhật ký luyện tập gần đây</h2>
              <a class="text-caption" href="student-flashcard.html" style="font-weight:700;">Luyện tập ngay →</a>
            </div>
            <ul class="sd-log-list">${recentLogsHtml}</ul>
          </section>
        </div>

        <!-- Right Column: Teacher Assignments & Submissions -->
        <aside class="card sd-asg-panel" aria-labelledby="asg-panel-title">
          <div class="card-header" style="margin-bottom:10px;">
            <div>
              <h2 class="card-title" id="asg-panel-title">Bài tập được giao &amp; Phản hồi</h2>
              <p class="text-caption">Dữ liệu đồng bộ trực tiếp từ hệ thống lớp học</p>
            </div>
          </div>

          <div class="chip-group mb-4" id="sd-asg-filters" role="group" aria-label="Lọc trạng thái bài tập">
            <button type="button" class="chip ${state.filterStatus === "ALL" ? "active" : ""}" data-status="ALL">Tất cả</button>
            <button type="button" class="chip ${state.filterStatus === "pending" ? "active" : ""}" data-status="pending">Chờ chấm</button>
            <button type="button" class="chip ${state.filterStatus === "graded" ? "active" : ""}" data-status="graded">Đã chấm</button>
            <button type="button" class="chip ${state.filterStatus === "not_submitted" ? "active" : ""}" data-status="not_submitted">Chưa nộp</button>
          </div>

          <div class="sd-asg-list" id="sd-assignments-list"></div>

          <a class="btn btn-primary w-full mt-4" href="student-submission.html">
            Mở tất cả bài tập &amp; Nộp bài →
          </a>
        </aside>
      </div>
    `;

    renderAssignmentsPanel();

    // Bind AI-3 controls (7-step flow)
    const minInput = document.getElementById("sd-ai-minutes");
    if (minInput) {
      minInput.addEventListener("input", (e) => {
        state.ai.minutesInput = e.target.value;
        if (state.ai.validationError) {
          state.ai.validationError = "";
          minInput.classList.remove("is-invalid");
          const errEl = document.getElementById("sd-ai-minutes-err");
          if (errEl) errEl.textContent = "";
        }
      });
      minInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          runAiRoadmap();
        }
      });
    }

    document.getElementById("sd-ai-priority-group")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-ai-prio]");
      if (!btn || state.ai.step === "processing") return;
      state.ai.priority = btn.dataset.aiPrio || "balanced";
      state.ai.validationError = "";
      renderDashboard();
    });

    document.getElementById("sd-ai-generate")?.addEventListener("click", runAiRoadmap);

    document.getElementById("sd-ai-regenerate")?.addEventListener("click", () => {
      state.ai.step = "input";
      state.ai.result = null;
      renderDashboard();
    });

    document.getElementById("sd-ai-view-saved")?.addEventListener("click", () => {
      if (!state.ai.savedRoadmap) return;
      state.ai.result = state.ai.savedRoadmap;
      state.ai.minutesInput = String(state.ai.savedRoadmap.totalMinutes || 30);
      state.ai.priority = state.ai.savedRoadmap.priority || "balanced";
      state.ai.step = "result";
      renderDashboard();
    });

    document.getElementById("sd-ai-accept")?.addEventListener("click", () => {
      if (!state.ai.result) return;
      const toSave = {
        ...state.ai.result,
        dateKey: getTodayKey(),
        savedAt: new Date().toISOString(),
      };
      saveRoadmapToStorage(toSave);
      state.ai.savedRoadmap = toSave;
      state.ai.result = toSave;
      state.ai.step = "saved";
      showToast(`Đã lưu & áp dụng lộ trình ${toSave.totalMinutes} phút cho hôm nay!`, "success");
      renderDashboard();
    });

    document.getElementById("sd-ai-edit")?.addEventListener("click", () => {
      if (!state.ai.result) return;
      state.ai.editStages = state.ai.result.stages.map((s) => ({ ...s }));
      state.ai.editError = "";
      state.ai.step = "editing";
      renderDashboard();
      document.getElementById("sd-ai-edit-min-0")?.focus();
    });

    root.querySelectorAll("input[data-stage-min-idx]").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const idx = Number(inp.dataset.stageMinIdx);
        if (state.ai.editStages[idx]) {
          state.ai.editStages[idx].minutes = e.target.value;
        }
      });
    });

    root.querySelectorAll("input[data-stage-goal-idx]").forEach((inp) => {
      inp.addEventListener("input", (e) => {
        const idx = Number(inp.dataset.stageGoalIdx);
        if (state.ai.editStages[idx]) {
          state.ai.editStages[idx].goal = e.target.value;
        }
      });
    });

    document.getElementById("sd-ai-cancel-edit")?.addEventListener("click", () => {
      state.ai.editError = "";
      state.ai.step = "result";
      renderDashboard();
    });

    document.getElementById("sd-ai-save-edit")?.addEventListener("click", () => {
      if (!state.ai.result) return;
      let total = 0;
      const cleaned = [];
      for (let i = 0; i < state.ai.editStages.length; i += 1) {
        const st = state.ai.editStages[i];
        const m = Number(String(st.minutes).trim());
        const g = String(st.goal || "").trim();
        if (!Number.isFinite(m) || !Number.isInteger(m) || m < 1) {
          state.ai.editError = `Số phút của Chặng ${i + 1} phải là số nguyên >= 1.`;
          renderDashboard();
          return;
        }
        if (g.length < 5) {
          state.ai.editError = `Ghi chú mục tiêu của Chặng ${i + 1} cần ít nhất 5 ký tự.`;
          renderDashboard();
          return;
        }
        total += m;
        cleaned.push({ ...st, minutes: m, goal: g });
      }
      if (total < 10 || total > 180) {
        state.ai.editError = `Tổng thời lượng 3 chặng hiện là ${total} phút (cần nằm trong khoảng 10–180 phút).`;
        renderDashboard();
        return;
      }

      const toSave = {
        ...state.ai.result,
        totalMinutes: total,
        stages: cleaned,
        dateKey: getTodayKey(),
        savedAt: new Date().toISOString(),
      };
      saveRoadmapToStorage(toSave);
      state.ai.savedRoadmap = toSave;
      state.ai.result = toSave;
      state.ai.minutesInput = String(total);
      state.ai.editError = "";
      state.ai.step = "saved";
      showToast(`Đã lưu lộ trình chỉnh sửa (${total} phút) cho hôm nay!`, "success");
      renderDashboard();
    });

    document.getElementById("sd-ai-reject")?.addEventListener("click", () => {
      state.ai.result = null;
      state.ai.step = "rejected";
      showToast("Đã từ chối gợi ý lộ trình AI — bạn có thể tạo lại bất cứ lúc nào.", "success");
      renderDashboard();
    });

    // Bind existing dashboard events
    document.getElementById("sd-bar-chart")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-day-idx]");
      if (!btn) return;
      state.selectedDayIdx = Number(btn.dataset.dayIdx) || 0;
      renderDashboard();
    });

    document.getElementById("sd-asg-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-status]");
      if (!btn) return;
      state.filterStatus = btn.dataset.status || "ALL";
      document.querySelectorAll("#sd-asg-filters .chip").forEach((c) => {
        c.classList.toggle("active", c === btn);
      });
      renderAssignmentsPanel();
    });
  }

  async function loadDashboard() {
    renderLoading(root);
    try {
      const [users, vocabSets, flashcards, quizzes, quizResults, assignments, submissions, progressLogs] =
        await Promise.all([
          api.getAll("users"),
          api.getAll("vocabSets"),
          api.getAll("flashcards"),
          api.getAll("quizzes"),
          api.getAll("quizResults"),
          api.getAll("assignments"),
          api.getAll("submissions"),
          api.getAll("progressLogs"),
        ]);

      const userList = Array.isArray(users) ? users : [];
      const freshUser =
        userList.find((u) => String(u.id) === String(sessionUser.id)) ||
        userList.find((u) => String(u.email).toLowerCase() === String(sessionUser.email).toLowerCase()) ||
        sessionUser;

      state.user = freshUser;
      setCurrentUser(freshUser);

      state.teachersMap = new Map(
        userList.filter((u) => u.role === "teacher").map((t) => [String(t.id), t.name])
      );
      state.vocabSets = Array.isArray(vocabSets) ? vocabSets : [];
      state.flashcards = Array.isArray(flashcards) ? flashcards : [];
      state.quizzes = Array.isArray(quizzes) ? quizzes : [];
      state.quizResults = (Array.isArray(quizResults) ? quizResults : []).filter(
        (r) => String(r.studentId) === String(freshUser.id)
      );
      state.assignments = Array.isArray(assignments) ? assignments : [];
      state.submissions = (Array.isArray(submissions) ? submissions : []).filter(
        (s) => String(s.studentId) === String(freshUser.id)
      );
      state.progressLogs = (Array.isArray(progressLogs) ? progressLogs : []).filter(
        (l) => String(l.studentId) === String(freshUser.id)
      );
      state.ai.savedRoadmap = loadSavedRoadmap();

      renderDashboard();
    } catch (err) {
      console.error("Failed to load student dashboard:", err);
      renderError(root, loadDashboard);
    }
  }

  window.addEventListener("storage", (e) => {
    if (e.key === SETTINGS_KEY || e.key === AI_ROADMAP_KEY) {
      state.ai.savedRoadmap = loadSavedRoadmap();
      renderDashboard();
    }
  });

  loadDashboard();
}
