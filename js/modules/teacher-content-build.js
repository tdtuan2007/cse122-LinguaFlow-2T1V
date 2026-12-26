import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["teacher", "admin"]);

if (sessionUser) {
  const SETTINGS_KEY = "linguaflow_settings";
  let activeUtterance = null;
  let speakTimer = null;

  function getDefaultAudioSpeed() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      const rate = Number(parsed?.audioSpeed);
      if (Number.isFinite(rate) && rate >= 0.5 && rate <= 2.0) return rate;
    } catch {
      // Ignore malformed settings JSON
    }
    return 1.0;
  }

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

  const state = {
    activeTab: "listening", // "listening" | "quiz"
    topics: [],
    listeningLessons: [],
    quizzes: [],
    selectedLessonId: null, // null when creating new
    isCreatingLesson: false,
    selectedQuizId: null,
    isCreatingQuiz: false,
    draftQuizQuestions: [],
    filterLevel: "ALL",
    showArchived: false,
    searchQuery: "",
  };

  renderAppShell({
    role: "teacher",
    activePage: "teacher-content-build",
    pageTitle: "Soạn Bài nghe & Đề Quiz",
    pageSubtitle: "Biên soạn Transcript tự trích xuất chỗ trống [blank] & bộ câu hỏi trắc nghiệm có giải thích",
    searchPlaceholder: "Tìm bài nghe hoặc bộ Quiz...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      renderActiveList();
    },
  });

  const root = document.getElementById("teacher-content-root");

  async function loadContent() {
    renderLoading(root);
    try {
      const [topics, listeningLessons, quizzes] = await Promise.all([
        api.getAll("topics"),
        api.getAll("listeningLessons"),
        api.getAll("quizzes"),
      ]);

      state.topics = topics;
      state.listeningLessons = listeningLessons;
      state.quizzes = quizzes;

      if (!state.selectedLessonId && listeningLessons.length > 0) {
        const firstL = listeningLessons.find((l) => l.status !== "archived") || listeningLessons[0];
        state.selectedLessonId = firstL.id;
      }
      if (!state.selectedQuizId && quizzes.length > 0) {
        const firstQ = quizzes.find((q) => q.status !== "archived") || quizzes[0];
        state.selectedQuizId = firstQ.id;
        syncDraftQuestionsFromSelectedQuiz();
      }

      renderPage();
    } catch {
      renderError(root, loadContent);
    }
  }

  function getTopicName(topicId) {
    const t = state.topics.find((item) => String(item.id) === String(topicId));
    return t ? t.name : `Chủ đề #${topicId}`;
  }

  function syncDraftQuestionsFromSelectedQuiz() {
    const quiz = state.quizzes.find((q) => String(q.id) === String(state.selectedQuizId));
    if (!quiz) {
      state.draftQuizQuestions = [createEmptyQuestion(1)];
      return;
    }
    state.draftQuizQuestions = (quiz.questions || []).map((q, idx) => ({
      id: q.id ?? idx + 1,
      question: q.question || "",
      options: [
        q.options?.[0] || "",
        q.options?.[1] || "",
        q.options?.[2] || "",
        q.options?.[3] || "",
      ],
      correctIndex: Number(q.correctIndex ?? q.answer ?? 0),
      explanation: q.explanation || "",
    }));
    if (state.draftQuizQuestions.length === 0) {
      state.draftQuizQuestions = [createEmptyQuestion(1)];
    }
  }

  function createEmptyQuestion(id) {
    return {
      id,
      question: "",
      options: ["", "", "", ""],
      correctIndex: 0,
      explanation: "",
    };
  }

  function renderPage() {
    const activeLessons = state.listeningLessons.filter((l) => l.status !== "archived");
    const activeQuizzes = state.quizzes.filter((q) => q.status !== "archived");
    const totalQuestions = activeQuizzes.reduce((sum, q) => sum + (q.questions?.length || 0), 0);
    const totalBlanks = activeLessons.reduce((sum, l) => sum + (l.blanks?.length || 0), 0);

    root.innerHTML = `
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <h1 class="text-h2" style="color:#ffffff;">
            Soạn Bài luyện nghe &amp; Bộ câu hỏi Quiz
          </h1>
          <p>
            Biên soạn bài luyện nghe điền từ vào chỗ trống (đặt từ cần điền trong ngoặc vuông [từ khóa]) và bộ câu hỏi trắc nghiệm 4 đáp án kèm giải thích chi tiết.
          </p>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button type="button" class="btn btn-accent" id="btn-hero-new-item">
            ${state.activeTab === "listening" ? "+ Tạo bài nghe mới" : "+ Tạo bộ Quiz mới"}
          </button>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Thống kê bài nghe và Quiz">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Bài luyện nghe</div>
            <div class="kpi-value" style="color:var(--color-primary);">${activeLessons.length} bài</div>
            <div class="kpi-meta">${totalBlanks} từ khóa điền chỗ trống (blanks)</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">🎧</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Bộ đề Quiz</div>
            <div class="kpi-value" style="color:var(--color-success);">${activeQuizzes.length} bộ</div>
            <div class="kpi-meta">${totalQuestions} câu hỏi có giải thích chi tiết</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">✓</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Chủ đề khả dụng</div>
            <div class="kpi-value" style="color:var(--color-info);">${state.topics.filter((t) => t.status !== "archived").length} chủ đề</div>
            <div class="kpi-meta">Đồng bộ 100% với trang Sinh viên</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">📚</span>
        </article>

        <article class="kpi-card" style="border-color:var(--color-accent);background:var(--color-accent-soft);">
          <div>
            <div class="kpi-label" style="color:var(--color-accent-hover);">Tab đang biên soạn</div>
            <div class="kpi-value" style="color:var(--color-accent-hover);font-size:22px;">
              ${state.activeTab === "listening" ? "Bài nghe" : "Đề Quiz"}
            </div>
            <div class="kpi-meta">Tạo mới · Chỉnh sửa · Lưu trữ</div>
          </div>
          <span class="kpi-icon amber" aria-hidden="true">✎</span>
        </article>
      </section>

      <!-- Tabs Switcher + Filters -->
      <div class="filter-bar" style="margin-bottom:18px;">
        <div class="flex gap-2" role="tablist" aria-label="Chuyển đổi loại nội dung">
          <button
            type="button"
            role="tab"
            aria-selected="${state.activeTab === "listening"}"
            class="btn ${state.activeTab === "listening" ? "btn-primary" : "btn-secondary"} btn-sm"
            id="tab-btn-listening"
          >
            Tab 1 — Bài nghe (${activeLessons.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected="${state.activeTab === "quiz"}"
            class="btn ${state.activeTab === "quiz" ? "btn-primary" : "btn-secondary"} btn-sm"
            id="tab-btn-quiz"
          >
            Tab 2 — Đề Quiz (${activeQuizzes.length})
          </button>
        </div>

        <div class="flex items-center gap-3" style="flex-wrap:wrap;">
          <div class="chip-group" id="cb-level-chips">
            ${["ALL", "A2", "B1", "B2"]
              .map(
                (lv) =>
                  `<button type="button" class="chip ${state.filterLevel === lv ? "active" : ""}" data-level="${lv}">${
                    lv === "ALL" ? "Tất cả" : lv
                  }</button>`
              )
              .join("")}
          </div>
          <label class="flex items-center gap-2" style="font-size:12.5px;color:var(--color-text-secondary);cursor:pointer;">
            <input type="checkbox" id="cb-show-archived" ${state.showArchived ? "checked" : ""} />
            <span>Hiện đã lưu trữ</span>
          </label>
        </div>
      </div>

      <!-- 2-Column Builder Workspace -->
      <div class="bento-grid" style="grid-template-columns:minmax(0,0.85fr) minmax(0,1.45fr);align-items:start;">
        <section class="card" aria-label="Danh sách nội dung">
          <div id="cb-list-root"></div>
        </section>

        <section class="card" aria-label="Trình biên soạn nội dung">
          <div id="cb-editor-root"></div>
        </section>
      </div>
    `;

    bindTopEvents();
    renderActiveList();
    renderActiveEditor();
  }

  function bindTopEvents() {
    document.getElementById("tab-btn-listening")?.addEventListener("click", () => {
      state.activeTab = "listening";
      renderPage();
    });

    document.getElementById("tab-btn-quiz")?.addEventListener("click", () => {
      state.activeTab = "quiz";
      if (!state.isCreatingQuiz) syncDraftQuestionsFromSelectedQuiz();
      renderPage();
    });

    document.getElementById("btn-hero-new-item")?.addEventListener("click", () => {
      if (state.activeTab === "listening") {
        state.isCreatingLesson = true;
        state.selectedLessonId = null;
      } else {
        state.isCreatingQuiz = true;
        state.selectedQuizId = null;
        state.draftQuizQuestions = [createEmptyQuestion(1)];
      }
      renderActiveList();
      renderActiveEditor();
    });

    document.querySelectorAll("#cb-level-chips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filterLevel = chip.getAttribute("data-level") || "ALL";
        document
          .querySelectorAll("#cb-level-chips .chip")
          .forEach((c) => c.classList.toggle("active", c === chip));
        renderActiveList();
      });
    });

    document.getElementById("cb-show-archived")?.addEventListener("change", (e) => {
      state.showArchived = e.target.checked;
      renderActiveList();
    });
  }

  function renderActiveList() {
    const listRoot = document.getElementById("cb-list-root");
    if (!listRoot) return;

    if (state.activeTab === "listening") {
      renderListeningList(listRoot);
    } else {
      renderQuizList(listRoot);
    }
  }

  function renderActiveEditor() {
    const editorRoot = document.getElementById("cb-editor-root");
    if (!editorRoot) return;

    if (state.activeTab === "listening") {
      renderListeningEditor(editorRoot);
    } else {
      renderQuizEditor(editorRoot);
    }
  }

  // ==================== TAB 1: LISTENING LESSONS ====================
  function renderListeningList(container) {
    const items = state.listeningLessons.filter((l) => {
      if (!state.showArchived && l.status === "archived") return false;
      if (state.filterLevel !== "ALL" && l.level !== state.filterLevel) return false;
      if (state.searchQuery) {
        const hay = `${l.title} ${getTopicName(l.topicId)} ${l.level}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    const headerHtml = `
      <div class="card-header">
        <div>
          <h2 class="card-title">Danh sách Bài nghe</h2>
          <p class="text-caption">${items.length} bài khớp bộ lọc</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-new-lesson">+ Bài nghe</button>
      </div>
    `;

    if (items.length === 0) {
      container.innerHTML = headerHtml + `<div id="cb-empty-slot"></div>`;
      renderEmpty(
        document.getElementById("cb-empty-slot"),
        `Chưa có bài luyện nghe nào phù hợp bộ lọc.
         <div style="margin-top:10px;">
           <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-cb-filter">Xóa bộ lọc</button>
         </div>`
      );
      document.getElementById("btn-new-lesson")?.addEventListener("click", startNewLesson);
      document.getElementById("btn-reset-cb-filter")?.addEventListener("click", resetFilters);
      return;
    }

    container.innerHTML = `
      ${headerHtml}
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${items
          .map((l) => {
            const isSelected = !state.isCreatingLesson && String(l.id) === String(state.selectedLessonId);
            const isArchived = l.status === "archived";
            const statusBadge =
              l.status === "published"
                ? `<span class="badge badge-success">Xuất bản</span>`
                : l.status === "draft"
                ? `<span class="badge badge-amber">Nháp</span>`
                : `<span class="badge badge-danger">Lưu trữ</span>`;
            return `
              <article
                data-select-lesson="${l.id}"
                style="padding:14px;border-radius:var(--radius-md);cursor:pointer;background:${
                  isSelected ? "var(--color-primary-bg)" : "var(--color-surface-subtle)"
                };border:${
                  isSelected ? "2px solid var(--color-primary)" : "1px solid var(--color-border)"
                };${isArchived ? "opacity:0.65;" : ""}"
              >
                <div class="flex items-center justify-between gap-2 mb-1">
                  <strong style="font-size:14px;color:var(--color-ink);">${escapeHtml(l.title)}</strong>
                  <span class="badge badge-teal">${escapeHtml(l.level)}</span>
                </div>
                <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;">
                  <span style="font-size:12px;color:var(--color-text-muted);">
                    ${escapeHtml(getTopicName(l.topicId))} · ${(l.blanks || []).length} blanks · ${l.durationSec || 90}s
                  </span>
                  ${statusBadge}
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    document.getElementById("btn-new-lesson")?.addEventListener("click", startNewLesson);
    container.querySelectorAll("[data-select-lesson]").forEach((el) => {
      el.addEventListener("click", () => {
        state.isCreatingLesson = false;
        state.selectedLessonId = el.getAttribute("data-select-lesson");
        renderActiveList();
        renderActiveEditor();
      });
    });
  }

  function startNewLesson() {
    state.isCreatingLesson = true;
    state.selectedLessonId = null;
    renderActiveList();
    renderActiveEditor();
  }

  function buildEditableTranscript(lesson) {
    if (!lesson) return "";
    let text = lesson.transcript || "";
    const blanks = Array.isArray(lesson.blanks) ? lesson.blanks : [];
    // If transcript doesn't already have [brackets], wrap first occurrence of each blank word
    if (!/\[[^\]]+\]/.test(text) && blanks.length > 0) {
      for (const word of blanks) {
        const escaped = String(word).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        text = text.replace(new RegExp(`\\b(${escaped})\\b`, "i"), "[$1]");
      }
    }
    return text;
  }

  function parseTranscriptMarkup(rawText) {
    const blanks = [];
    const regex = /\[([^\[\]]+)\]/g;
    let match;
    while ((match = regex.exec(rawText)) !== null) {
      const cleaned = match[1].trim();
      if (cleaned) blanks.push(cleaned);
    }
    const cleanTranscript = rawText.replace(/\[([^\[\]]+)\]/g, "$1").trim();
    return { cleanTranscript, blanks };
  }

  function renderListeningEditor(container) {
    const lesson = state.isCreatingLesson
      ? null
      : state.listeningLessons.find((l) => String(l.id) === String(state.selectedLessonId));

    const activeTopics = state.topics.filter((t) => t.status !== "archived");
    const editableTranscript = lesson
      ? buildEditableTranscript(lesson)
      : "Good morning. May I see your [passport] and boarding [pass] before entering the [gate]?";

    const isArchived = lesson?.status === "archived";

    container.innerHTML = `
      <div class="card-header" style="flex-wrap:wrap;">
        <div>
          <h2 class="card-title">
            ${lesson ? `Biên soạn: ${escapeHtml(lesson.title)}` : "Tạo bài luyện nghe mới"}
          </h2>
          <p class="text-caption">Dùng cú pháp <code>[từ_cần_điền]</code> trong Transcript để tự động tạo chỗ trống</p>
        </div>
        ${
          lesson
            ? `<div class="flex gap-2">
                 ${
                   isArchived
                     ? `<button type="button" class="btn btn-primary btn-sm" id="btn-restore-lesson">Khôi phục</button>`
                     : `<button type="button" class="btn btn-danger-soft btn-sm" id="btn-archive-lesson">Lưu trữ</button>`
                 }
               </div>`
            : ""
        }
      </div>

      <form id="form-listening" novalidate>
        <div class="form-group">
          <label class="form-label" for="ls-title">
            Tiêu đề bài nghe <span style="color:var(--color-danger);">*</span>
          </label>
          <input class="form-control" id="ls-title" type="text" value="${escapeAttr(lesson?.title || "")}" placeholder="VD: Đoạn hội thoại tại sân bay quốc tế" required />
          <div class="form-error hidden" id="err-ls-title"></div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="ls-topic">Chủ đề</label>
            <select class="form-select" id="ls-topic">
              ${activeTopics
                .map(
                  (t) =>
                    `<option value="${t.id}" ${String(lesson?.topicId) === String(t.id) ? "selected" : ""}>${escapeHtml(t.name)} (${escapeHtml(t.level)})</option>`
                )
                .join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="ls-level">Cấp độ CEFR</label>
            <select class="form-select" id="ls-level">
              ${["A1", "A2", "B1", "B2", "C1", "C2"]
                .map((lv) => `<option value="${lv}" ${(lesson?.level || "B1") === lv ? "selected" : ""}>${lv}</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="ls-audio">Đường dẫn tệp âm thanh (Audio)</label>
            <input class="form-control" id="ls-audio" type="text" value="${escapeAttr(lesson?.audioUrl || "assets/audio/lesson-new.mp3")}" placeholder="assets/audio/lesson1.mp3" />
          </div>

          <div class="form-group">
            <label class="form-label" for="ls-duration">Thời lượng (giây)</label>
            <input class="form-control" id="ls-duration" type="number" min="15" max="600" value="${lesson?.durationSec || 95}" />
          </div>
        </div>

        <div class="form-group">
          <div class="flex items-center justify-between gap-2 mb-1">
            <label class="form-label" for="ls-transcript" style="margin:0;">
              Transcript có đánh dấu chỗ trống <code>[blank]</code> <span style="color:var(--color-danger);">*</span>
            </label>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-tts-preview" style="min-height:30px;padding:0 10px;font-size:12px;">
              🔊 Đọc thử TTS
            </button>
          </div>
          <textarea class="form-textarea" id="ls-transcript" rows="4" required>${escapeHtml(editableTranscript)}</textarea>
          <div class="form-error hidden" id="err-ls-transcript"></div>
        </div>

        <!-- Live Extracted Blanks & Student Preview -->
        <div
          style="padding:14px;border-radius:var(--radius-md);background:var(--color-surface-subtle);border:1px solid var(--color-border);margin-bottom:16px;"
        >
          <div style="font-size:12px;font-weight:700;color:var(--color-text-muted);margin-bottom:8px;text-transform:uppercase;">
            Danh sách từ khóa điền chỗ trống
          </div>
          <div class="flex gap-2 mb-3" id="ls-blanks-badges" style="flex-wrap:wrap;"></div>

          <div style="font-size:12px;font-weight:700;color:var(--color-text-muted);margin-bottom:6px;text-transform:uppercase;">
            Xem trước giao diện điền từ của Sinh viên
          </div>
          <div id="ls-student-preview" style="font-size:14px;line-height:2;color:var(--color-ink);"></div>
        </div>

        <div class="form-row" style="align-items:end;">
          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label" for="ls-status">Trạng thái phát hành</label>
            <select class="form-select" id="ls-status">
              <option value="published" ${(lesson?.status || "published") === "published" ? "selected" : ""}>Xuất bản (Published)</option>
              <option value="draft" ${lesson?.status === "draft" ? "selected" : ""}>Bản nháp (Draft)</option>
            </select>
          </div>

          <div class="flex gap-2" style="justify-content:flex-end;">
            <button type="submit" class="btn btn-primary" id="btn-save-lesson">
              ${lesson ? "Lưu thay đổi bài nghe" : "Tạo bài nghe mới"}
            </button>
          </div>
        </div>
      </form>
    `;

    const transcriptInput = document.getElementById("ls-transcript");
    const updatePreview = () => {
      const raw = transcriptInput.value;
      const { blanks } = parseTranscriptMarkup(raw);
      const badgesEl = document.getElementById("ls-blanks-badges");
      const previewEl = document.getElementById("ls-student-preview");

      if (blanks.length === 0) {
        badgesEl.innerHTML = `<span class="badge badge-danger">Chưa có từ nào trong ngoặc [word]</span>`;
      } else {
        badgesEl.innerHTML = blanks
          .map((w, i) => `<span class="badge badge-teal">#${i + 1}: ${escapeHtml(w)}</span>`)
          .join("");
      }

      const previewHtml = escapeHtml(raw).replace(
        /\[([^\[\]]+)\]/g,
        (_, w) =>
          `<input type="text" class="blank-input" placeholder="${escapeAttr(w.trim())}" style="display:inline-block;width:110px;padding:2px 8px;margin:0 4px;border:1.5px dashed var(--color-primary);border-radius:6px;background:var(--color-surface);color:var(--color-primary);font-size:13px;" readonly />`
      );
      previewEl.innerHTML = previewHtml || `<span style="color:var(--color-text-muted);">Nhập nội dung Transcript để xem trước...</span>`;
    };

    transcriptInput?.addEventListener("input", updatePreview);
    updatePreview();

    document.getElementById("btn-tts-preview")?.addEventListener("click", () => {
      const { cleanTranscript } = parseTranscriptMarkup(transcriptInput.value);
      if (!cleanTranscript) return;
      if ("speechSynthesis" in window) {
        const displayRate = getDefaultAudioSpeed();
        const engineRate =
          displayRate <= 0.8
            ? Math.max(0.45, Number((displayRate * 0.65).toFixed(2)))
            : displayRate >= 1.2
              ? Number((displayRate * 1.12).toFixed(2))
              : displayRate;

        if (speakTimer) {
          clearTimeout(speakTimer);
          speakTimer = null;
        }
        window.speechSynthesis.cancel();

        const voice = pickEnglishVoice();
        const u = new SpeechSynthesisUtterance(cleanTranscript);
        u.lang = voice?.lang || "en-US";
        if (voice) u.voice = voice;
        u.rate = engineRate;
        activeUtterance = u;

        speakTimer = setTimeout(() => {
          speakTimer = null;
          window.speechSynthesis.speak(u);
        }, 40);

        showToast(`Đang đọc mẫu Transcript (${displayRate}x)...`, "success");
      } else {
        showToast("Trình duyệt không hỗ trợ đọc mẫu TTS.", "error");
      }
    });

    document.getElementById("btn-archive-lesson")?.addEventListener("click", async () => {
      if (!lesson) return;
      try {
        const updated = await api.archive("listeningLessons", lesson.id);
        const idx = state.listeningLessons.findIndex((l) => String(l.id) === String(lesson.id));
        if (idx !== -1 && updated) state.listeningLessons[idx] = updated;
        showToast("Đã lưu trữ bài nghe (Archive).", "success");
        renderPage();
      } catch {
        showToast("Không thể lưu trữ bài nghe.", "error");
      }
    });

    document.getElementById("btn-restore-lesson")?.addEventListener("click", async () => {
      if (!lesson) return;
      try {
        const updated = await api.update("listeningLessons", lesson.id, { status: "published" });
        const idx = state.listeningLessons.findIndex((l) => String(l.id) === String(lesson.id));
        if (idx !== -1 && updated) state.listeningLessons[idx] = updated;
        showToast("Đã khôi phục bài nghe.", "success");
        renderPage();
      } catch {
        showToast("Không thể khôi phục bài nghe.", "error");
      }
    });

    document.getElementById("form-listening")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearErrors(e.currentTarget);

      const title = document.getElementById("ls-title").value.trim();
      const topicId = Number(document.getElementById("ls-topic").value);
      const level = document.getElementById("ls-level").value;
      const audioUrl = document.getElementById("ls-audio").value.trim() || "assets/audio/lesson.mp3";
      const durationSec = Number(document.getElementById("ls-duration").value) || 90;
      const status = document.getElementById("ls-status").value;
      const { cleanTranscript, blanks } = parseTranscriptMarkup(transcriptInput.value);

      let valid = true;
      if (!title || title.length < 3) {
        setFieldError("ls-title", "err-ls-title", "Tiêu đề bài nghe tối thiểu 3 ký tự.");
        valid = false;
      }
      if (!cleanTranscript) {
        setFieldError("ls-transcript", "err-ls-transcript", "Vui lòng nhập nội dung Transcript.");
        valid = false;
      } else if (blanks.length === 0) {
        setFieldError(
          "ls-transcript",
          "err-ls-transcript",
          "Cần đánh dấu ít nhất 1 từ cần điền bằng ngoặc vuông, ví dụ [passport]."
        );
        valid = false;
      }
      if (!valid) return;

      const btn = document.getElementById("btn-save-lesson");
      btn.disabled = true;
      btn.textContent = "Đang lưu...";

      const payload = {
        topicId,
        title,
        level,
        audioUrl,
        durationSec,
        transcript: cleanTranscript,
        blanks,
        questions: blanks.map((_, idx) => idx + 1),
        status,
      };

      try {
        if (lesson) {
          const updated = await api.update("listeningLessons", lesson.id, payload);
          const idx = state.listeningLessons.findIndex((l) => String(l.id) === String(lesson.id));
          if (idx !== -1 && updated) state.listeningLessons[idx] = updated;
          showToast(`Đã cập nhật bài nghe (${blanks.length} blanks)!`, "success");
        } else {
          const created = await api.create("listeningLessons", payload);
          state.listeningLessons.push(created);
          state.isCreatingLesson = false;
          state.selectedLessonId = created.id;
          showToast(`Đã tạo bài nghe mới (${blanks.length} blanks)!`, "success");
        }
        renderPage();
      } catch {
        showToast("Không thể lưu bài nghe. Vui lòng thử lại.", "error");
      } finally {
        btn.disabled = false;
      }
    });
  }

  // ==================== TAB 2: QUIZZES ====================
  function renderQuizList(container) {
    const items = state.quizzes.filter((q) => {
      if (!state.showArchived && q.status === "archived") return false;
      if (state.filterLevel !== "ALL" && q.level !== state.filterLevel) return false;
      if (state.searchQuery) {
        const hay = `${q.title} ${getTopicName(q.topicId)} ${q.level}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    const headerHtml = `
      <div class="card-header">
        <div>
          <h2 class="card-title">Danh sách Đề Quiz</h2>
          <p class="text-caption">${items.length} bộ khớp bộ lọc</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-new-quiz">+ Đề Quiz</button>
      </div>
    `;

    if (items.length === 0) {
      container.innerHTML = headerHtml + `<div id="cb-quiz-empty-slot"></div>`;
      renderEmpty(
        document.getElementById("cb-quiz-empty-slot"),
        `Chưa có bộ Quiz nào khớp bộ lọc.
         <div style="margin-top:10px;">
           <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-cb-filter">Xóa bộ lọc</button>
         </div>`
      );
      document.getElementById("btn-new-quiz")?.addEventListener("click", startNewQuiz);
      document.getElementById("btn-reset-cb-filter")?.addEventListener("click", resetFilters);
      return;
    }

    container.innerHTML = `
      ${headerHtml}
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${items
          .map((q) => {
            const isSelected = !state.isCreatingQuiz && String(q.id) === String(state.selectedQuizId);
            const isArchived = q.status === "archived";
            const statusBadge =
              q.status === "published"
                ? `<span class="badge badge-success">Xuất bản</span>`
                : q.status === "draft"
                ? `<span class="badge badge-amber">Nháp</span>`
                : `<span class="badge badge-danger">Lưu trữ</span>`;
            return `
              <article
                data-select-quiz="${q.id}"
                style="padding:14px;border-radius:var(--radius-md);cursor:pointer;background:${
                  isSelected ? "var(--color-primary-bg)" : "var(--color-surface-subtle)"
                };border:${
                  isSelected ? "2px solid var(--color-primary)" : "1px solid var(--color-border)"
                };${isArchived ? "opacity:0.65;" : ""}"
              >
                <div class="flex items-center justify-between gap-2 mb-1">
                  <strong style="font-size:14px;color:var(--color-ink);">${escapeHtml(q.title)}</strong>
                  <span class="badge badge-teal">${escapeHtml(q.level)}</span>
                </div>
                <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;">
                  <span style="font-size:12px;color:var(--color-text-muted);">
                    ${escapeHtml(getTopicName(q.topicId))} · ${(q.questions || []).length} câu · ${q.durationMinutes || 10} phút
                  </span>
                  ${statusBadge}
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    document.getElementById("btn-new-quiz")?.addEventListener("click", startNewQuiz);
    container.querySelectorAll("[data-select-quiz]").forEach((el) => {
      el.addEventListener("click", () => {
        state.isCreatingQuiz = false;
        state.selectedQuizId = el.getAttribute("data-select-quiz");
        syncDraftQuestionsFromSelectedQuiz();
        renderActiveList();
        renderActiveEditor();
      });
    });
  }

  function startNewQuiz() {
    state.isCreatingQuiz = true;
    state.selectedQuizId = null;
    state.draftQuizQuestions = [createEmptyQuestion(1)];
    renderActiveList();
    renderActiveEditor();
  }

  function readQuestionsFromDom() {
    const blocks = document.querySelectorAll("[data-q-index]");
    const result = [];
    blocks.forEach((blk, idx) => {
      const qText = blk.querySelector(".q-text")?.value.trim() || "";
      const optInputs = blk.querySelectorAll(".q-opt");
      const options = Array.from(optInputs).map((inp) => inp.value.trim());
      const correctIndex = Number(blk.querySelector(".q-correct")?.value ?? 0);
      const explanation = blk.querySelector(".q-explain")?.value.trim() || "";
      result.push({
        id: idx + 1,
        question: qText,
        options,
        answer: correctIndex,
        correctIndex,
        explanation,
      });
    });
    return result;
  }

  function renderQuizEditor(container) {
    const quiz = state.isCreatingQuiz
      ? null
      : state.quizzes.find((q) => String(q.id) === String(state.selectedQuizId));

    const activeTopics = state.topics.filter((t) => t.status !== "archived");
    const isArchived = quiz?.status === "archived";

    container.innerHTML = `
      <div class="card-header" style="flex-wrap:wrap;">
        <div>
          <h2 class="card-title">
            ${quiz ? `Biên soạn Quiz: ${escapeHtml(quiz.title)}` : "Tạo bộ đề Quiz mới"}
          </h2>
          <p class="text-caption">Mỗi câu hỏi gồm 4 đáp án A/B/C/D, đáp án đúng &amp; phần giải thích chi tiết</p>
        </div>
        ${
          quiz
            ? `<div class="flex gap-2">
                 ${
                   isArchived
                     ? `<button type="button" class="btn btn-primary btn-sm" id="btn-restore-quiz">Khôi phục</button>`
                     : `<button type="button" class="btn btn-danger-soft btn-sm" id="btn-archive-quiz">Lưu trữ</button>`
                 }
               </div>`
            : ""
        }
      </div>

      <form id="form-quiz" novalidate>
        <div class="form-group">
          <label class="form-label" for="qz-title">
            Tên bộ đề Quiz <span style="color:var(--color-danger);">*</span>
          </label>
          <input class="form-control" id="qz-title" type="text" value="${escapeAttr(quiz?.title || "")}" placeholder="VD: Ôn tập Câu điều kiện loại 1 & 2" required />
          <div class="form-error hidden" id="err-qz-title"></div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="qz-topic">Chủ đề</label>
            <select class="form-select" id="qz-topic">
              ${activeTopics
                .map(
                  (t) =>
                    `<option value="${t.id}" ${String(quiz?.topicId) === String(t.id) ? "selected" : ""}>${escapeHtml(t.name)} (${escapeHtml(t.level)})</option>`
                )
                .join("")}
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="qz-level">Cấp độ CEFR</label>
            <select class="form-select" id="qz-level">
              ${["A1", "A2", "B1", "B2", "C1", "C2"]
                .map((lv) => `<option value="${lv}" ${(quiz?.level || "B1") === lv ? "selected" : ""}>${lv}</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="qz-duration">Thời gian làm bài (phút)</label>
            <input class="form-control" id="qz-duration" type="number" min="1" max="120" value="${quiz?.durationMinutes || 10}" />
          </div>

          <div class="form-group">
            <label class="form-label" for="qz-status">Trạng thái phát hành</label>
            <select class="form-select" id="qz-status">
              <option value="published" ${(quiz?.status || "published") === "published" ? "selected" : ""}>Xuất bản (Published)</option>
              <option value="draft" ${quiz?.status === "draft" ? "selected" : ""}>Bản nháp (Draft)</option>
            </select>
          </div>
        </div>

        <!-- Dynamic Questions List -->
        <div class="flex items-center justify-between gap-2 mb-3">
          <strong style="font-size:14px;color:var(--color-ink);">
            Danh sách câu hỏi (${state.draftQuizQuestions.length} câu)
          </strong>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-add-question">+ Thêm câu hỏi</button>
        </div>

        <div id="qz-questions-error" class="alert alert-danger hidden" role="alert"></div>

        <div id="qz-questions-list" style="display:flex;flex-direction:column;gap:14px;margin-bottom:18px;">
          ${state.draftQuizQuestions
            .map(
              (q, idx) => `
              <div
                data-q-index="${idx}"
                style="padding:16px;border-radius:var(--radius-md);background:var(--color-surface-subtle);border:1px solid var(--color-border);"
              >
                <div class="flex items-center justify-between gap-2 mb-2">
                  <span class="badge badge-teal">Câu ${idx + 1}</span>
                  ${
                    state.draftQuizQuestions.length > 1
                      ? `<button type="button" class="btn btn-danger-soft btn-sm" data-remove-q="${idx}" style="min-height:28px;padding:0 10px;font-size:12px;">Xóa câu</button>`
                      : ""
                  }
                </div>

                <div class="form-group">
                  <label class="form-label">Nội dung câu hỏi *</label>
                  <input class="form-control q-text" type="text" value="${escapeAttr(q.question)}" placeholder="VD: She ___ to London twice." />
                </div>

                <div class="form-row">
                  ${["A", "B", "C", "D"]
                    .map(
                      (letter, optIdx) => `
                      <div class="form-group">
                        <label class="form-label">Đáp án ${letter} *</label>
                        <input class="form-control q-opt" type="text" value="${escapeAttr(q.options[optIdx] || "")}" placeholder="Nhập phương án ${letter}" />
                      </div>`
                    )
                    .join("")}
                </div>

                <div class="form-row">
                  <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Đáp án đúng *</label>
                    <select class="form-select q-correct">
                      <option value="0" ${q.correctIndex === 0 ? "selected" : ""}>A</option>
                      <option value="1" ${q.correctIndex === 1 ? "selected" : ""}>B</option>
                      <option value="2" ${q.correctIndex === 2 ? "selected" : ""}>C</option>
                      <option value="3" ${q.correctIndex === 3 ? "selected" : ""}>D</option>
                    </select>
                  </div>

                  <div class="form-group" style="margin-bottom:0;">
                    <label class="form-label">Giải thích đáp án *</label>
                    <input class="form-control q-explain" type="text" value="${escapeAttr(q.explanation)}" placeholder="Giải thích rõ vì sao đáp án này đúng..." />
                  </div>
                </div>
              </div>
            `
            )
            .join("")}
        </div>

        <div class="flex gap-2" style="justify-content:flex-end;">
          <button type="submit" class="btn btn-primary" id="btn-save-quiz">
            ${quiz ? "Lưu bộ đề Quiz" : "Tạo bộ đề Quiz mới"}
          </button>
        </div>
      </form>
    `;

    document.getElementById("btn-add-question")?.addEventListener("click", () => {
      state.draftQuizQuestions = readQuestionsFromDom();
      state.draftQuizQuestions.push(createEmptyQuestion(state.draftQuizQuestions.length + 1));
      renderActiveEditor();
    });

    container.querySelectorAll("[data-remove-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-remove-q"));
        state.draftQuizQuestions = readQuestionsFromDom();
        state.draftQuizQuestions.splice(idx, 1);
        renderActiveEditor();
      });
    });

    document.getElementById("btn-archive-quiz")?.addEventListener("click", async () => {
      if (!quiz) return;
      try {
        const updated = await api.archive("quizzes", quiz.id);
        const idx = state.quizzes.findIndex((q) => String(q.id) === String(quiz.id));
        if (idx !== -1 && updated) state.quizzes[idx] = updated;
        showToast("Đã lưu trữ bộ Quiz (Archive).", "success");
        renderPage();
      } catch {
        showToast("Không thể lưu trữ bộ Quiz.", "error");
      }
    });

    document.getElementById("btn-restore-quiz")?.addEventListener("click", async () => {
      if (!quiz) return;
      try {
        const updated = await api.update("quizzes", quiz.id, { status: "published" });
        const idx = state.quizzes.findIndex((q) => String(q.id) === String(quiz.id));
        if (idx !== -1 && updated) state.quizzes[idx] = updated;
        showToast("Đã khôi phục bộ Quiz.", "success");
        renderPage();
      } catch {
        showToast("Không thể khôi phục bộ Quiz.", "error");
      }
    });

    document.getElementById("form-quiz")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearErrors(e.currentTarget);
      const qErrBox = document.getElementById("qz-questions-error");
      qErrBox.classList.add("hidden");

      const title = document.getElementById("qz-title").value.trim();
      const topicId = Number(document.getElementById("qz-topic").value);
      const level = document.getElementById("qz-level").value;
      const durationMinutes = Number(document.getElementById("qz-duration").value) || 10;
      const status = document.getElementById("qz-status").value;
      const questions = readQuestionsFromDom();

      let valid = true;
      if (!title || title.length < 3) {
        setFieldError("qz-title", "err-qz-title", "Tên bộ đề Quiz tối thiểu 3 ký tự.");
        valid = false;
      }

      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        if (!q.question || q.options.some((opt) => !opt) || !q.explanation) {
          qErrBox.textContent = `Câu ${i + 1}: Vui lòng điền đủ nội dung câu hỏi, cả 4 đáp án A/B/C/D và phần giải thích (explanation).`;
          qErrBox.classList.remove("hidden");
          valid = false;
          break;
        }
      }
      if (!valid) return;

      const btn = document.getElementById("btn-save-quiz");
      btn.disabled = true;
      btn.textContent = "Đang lưu...";

      const payload = { topicId, title, level, durationMinutes, status, questions };

      try {
        if (quiz) {
          const updated = await api.update("quizzes", quiz.id, payload);
          const idx = state.quizzes.findIndex((q) => String(q.id) === String(quiz.id));
          if (idx !== -1 && updated) state.quizzes[idx] = updated;
          state.draftQuizQuestions = questions;
          showToast(`Đã lưu bộ Quiz (${questions.length} câu hỏi)!`, "success");
        } else {
          const created = await api.create("quizzes", payload);
          state.quizzes.push(created);
          state.isCreatingQuiz = false;
          state.selectedQuizId = created.id;
          state.draftQuizQuestions = questions;
          showToast(`Đã tạo bộ Quiz mới (${questions.length} câu hỏi)!`, "success");
        }
        renderPage();
      } catch {
        showToast("Không thể lưu bộ Quiz. Vui lòng thử lại.", "error");
      } finally {
        btn.disabled = false;
      }
    });
  }

  function resetFilters() {
    state.filterLevel = "ALL";
    state.searchQuery = "";
    state.showArchived = false;
    const gSearch = document.getElementById("lf-global-search");
    if (gSearch) gSearch.value = "";
    renderPage();
  }

  function setFieldError(inputId, errId, msg) {
    document.getElementById(inputId)?.classList.add("is-invalid");
    const el = document.getElementById(errId);
    if (el) {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function clearErrors(formEl) {
    formEl?.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
    formEl?.querySelectorAll(".form-error").forEach((el) => {
      el.textContent = "";
      el.classList.add("hidden");
    });
  }

  loadContent();
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, "&#39;");
}
