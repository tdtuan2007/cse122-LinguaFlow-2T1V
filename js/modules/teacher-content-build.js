import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["teacher", "admin"]);

if (sessionUser) {
  const state = {
    activeTab: "listening", // "listening" | "quiz"
    topics: [],
    listeningLessons: [],
    quizzes: [],
    selectedLessonId: null,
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

      renderPage();
    } catch {
      renderError(root, loadContent);
    }
  }

  function getTopicName(topicId) {
    const t = state.topics.find((item) => String(item.id) === String(topicId));
    return t ? t.name : `Chủ đề #${topicId}`;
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
            Đánh dấu từ cần điền bằng ngoặc vuông <code>[word]</code> để tự động sinh mảng <code>blanks[]</code>, và soạn câu hỏi trắc nghiệm 4 đáp án kèm giải thích tức thì.
          </p>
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
            <div class="kpi-meta">CRUD: Tạo · Sửa · Lưu trữ (Archive)</div>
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

        <section class="card" aria-label="Chi tiết nội dung">
          <div id="cb-editor-root"></div>
        </section>
      </div>
    `;

    bindTopEvents();
    renderActiveList();
    renderActiveDetail();
  }

  function bindTopEvents() {
    document.getElementById("tab-btn-listening")?.addEventListener("click", () => {
      state.activeTab = "listening";
      renderPage();
    });

    document.getElementById("tab-btn-quiz")?.addEventListener("click", () => {
      state.activeTab = "quiz";
      renderPage();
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

  function resetFilters() {
    state.filterLevel = "ALL";
    state.showArchived = false;
    state.searchQuery = "";
    const topSearch = document.getElementById("topbar-search-input");
    if (topSearch) topSearch.value = "";
    renderPage();
  }

  function renderActiveList() {
    const listRoot = document.getElementById("cb-list-root");
    if (!listRoot) return;

    if (state.activeTab === "listening") {
      renderListeningList(listRoot);
    } else {
      renderEmpty(listRoot, "Đang hoàn thiện trình biên soạn Bộ đề Quiz (Tab 2).");
    }
  }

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
      document.getElementById("btn-reset-cb-filter")?.addEventListener("click", resetFilters);
      return;
    }

    container.innerHTML = `
      ${headerHtml}
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${items
          .map((l) => {
            const isSelected = String(l.id) === String(state.selectedLessonId);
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

    container.querySelectorAll("[data-select-lesson]").forEach((el) => {
      el.addEventListener("click", () => {
        state.selectedLessonId = el.getAttribute("data-select-lesson");
        renderActiveList();
        renderActiveDetail();
      });
    });
  }

  function renderActiveDetail() {
    const editorRoot = document.getElementById("cb-editor-root");
    if (!editorRoot) return;

    if (state.activeTab !== "listening") {
      renderEmpty(editorRoot, "Chọn Tab 1 để xem danh sách bài luyện nghe.");
      return;
    }

    const lesson = state.listeningLessons.find((l) => String(l.id) === String(state.selectedLessonId));
    if (!lesson) {
      renderEmpty(editorRoot, "Chọn một bài nghe ở cột bên trái để xem thông tin chi tiết.");
      return;
    }

    editorRoot.innerHTML = `
      <div class="card-header">
        <div>
          <h2 class="card-title">${escapeHtml(lesson.title)}</h2>
          <p class="text-caption">${escapeHtml(getTopicName(lesson.topicId))} · Trình độ ${escapeHtml(lesson.level)} · ${lesson.durationSec || 90}s</p>
        </div>
        <span class="badge badge-teal">${(lesson.blanks || []).length} blanks</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div style="padding:14px;border-radius:var(--radius-md);background:var(--color-surface-subtle);border:1px solid var(--color-border);line-height:1.7;">
          ${escapeHtml(lesson.transcript || "")}
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          ${(lesson.blanks || [])
            .map((w, idx) => `<span class="badge badge-teal">#${idx + 1} ${escapeHtml(w)}</span>`)
            .join("")}
        </div>
      </div>
    `;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  loadContent();
}
