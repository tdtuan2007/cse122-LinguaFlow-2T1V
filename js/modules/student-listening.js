/* ==========================================================================
   LinguaFlow — Student Listening & Transcript Module (js/modules/student-listening.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-07 (Điểm nhấn 2: Nghe + Transcript)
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
  const WAVE_HEIGHTS = [
    36, 62, 84, 52, 76, 95, 58, 40, 88, 70, 48, 82, 92, 64, 42, 74, 86, 54, 68, 56, 38, 66, 78, 46,
  ];

  const state = {
    lessons: [],
    topicsMap: new Map(),
    filterLevel: "ALL",
    searchQuery: "",
    activeLessonId: null,
    playbackRate: 1.0,
    isPlaying: false,
    elapsedSec: 0,
  };

  let timerHandle = null;

  renderAppShell({
    role: "student",
    activePage: "student-listening",
    pageTitle: "Luyện nghe điền từ & Transcript",
    pageSubtitle: "Audio phân cấp A2–B2 · Điền từ vào chỗ trống · Bật/tắt Transcript nghe lại từng câu",
    searchPlaceholder: "Tìm bài nghe theo tiêu đề, chủ đề, từ khóa...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      ensureActiveLesson();
      renderPage();
    },
  });

  const root = document.getElementById("student-listening-root");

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

  function getFilteredLessons() {
    return state.lessons.filter((lesson) => {
      if (lesson.status === "archived") return false;
      if (state.filterLevel !== "ALL" && String(lesson.level).toUpperCase() !== state.filterLevel) {
        return false;
      }
      if (state.searchQuery) {
        const topicName = state.topicsMap.get(String(lesson.topicId)) || "";
        const hay = `${lesson.title} ${lesson.level} ${topicName} ${lesson.transcript}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });
  }

  function getActiveLesson() {
    const list = getFilteredLessons();
    if (list.length === 0) return null;
    return list.find((l) => String(l.id) === String(state.activeLessonId)) || list[0];
  }

  function ensureActiveLesson() {
    const list = getFilteredLessons();
    if (list.length === 0) {
      state.activeLessonId = null;
      return;
    }
    if (!list.some((l) => String(l.id) === String(state.activeLessonId))) {
      selectLesson(list[0].id, false);
    }
  }

  function stopPlayback() {
    state.isPlaying = false;
    if (timerHandle) {
      clearInterval(timerHandle);
      timerHandle = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function selectLesson(lessonId, shouldRender = true) {
    stopPlayback();
    state.activeLessonId = lessonId;
    state.elapsedSec = 0;
    if (shouldRender) renderPage();
  }

  function updateAudioUiTick(lesson) {
    const duration = Number(lesson.durationSec) || 90;
    const timeEl = document.getElementById("sl-audio-time");
    if (timeEl) {
      timeEl.textContent = `${formatSec(state.elapsedSec)} / ${formatSec(duration)}`;
    }
    const progressRatio = Math.min(1, state.elapsedSec / duration);
    const activeBars = Math.round(progressRatio * WAVE_HEIGHTS.length);
    document.querySelectorAll("#sl-audio-wave span").forEach((bar, i) => {
      bar.classList.toggle("active", i < activeBars);
    });
  }

  function togglePlayFull(lesson) {
    if (state.isPlaying) {
      stopPlayback();
      renderPage();
      return;
    }

    const duration = Number(lesson.durationSec) || 90;
    if (state.elapsedSec >= duration) {
      state.elapsedSec = 0;
    }

    state.isPlaying = true;
    renderPage();

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(lesson.transcript);
      utterance.lang = "en-US";
      utterance.rate = state.playbackRate;
      utterance.onend = () => {
        if (state.isPlaying) {
          stopPlayback();
          state.elapsedSec = duration;
          renderPage();
        }
      };
      window.speechSynthesis.speak(utterance);
    } else {
      showToast("Đang chạy chế độ audio mô phỏng (trình duyệt không hỗ trợ Speech API).", "success");
    }

    timerHandle = setInterval(() => {
      state.elapsedSec = Math.min(duration, state.elapsedSec + state.playbackRate);
      updateAudioUiTick(lesson);
      if (state.elapsedSec >= duration) {
        stopPlayback();
        renderPage();
      }
    }, 1000);
  }

  function renderPage() {
    const filtered = getFilteredLessons();
    const activeLesson = getActiveLesson();

    const filterBarHtml = `
      <div class="filter-bar">
        <div class="chip-group" id="sl-level-filters" role="group" aria-label="Lọc cấp độ bài nghe">
          <button type="button" class="chip ${state.filterLevel === "ALL" ? "active" : ""}" data-level="ALL">Tất cả cấp độ</button>
          <button type="button" class="chip ${state.filterLevel === "A2" ? "active" : ""}" data-level="A2">A2 · Sơ cấp</button>
          <button type="button" class="chip ${state.filterLevel === "B1" ? "active" : ""}" data-level="B1">B1 · Trung cấp</button>
          <button type="button" class="chip ${state.filterLevel === "B2" ? "active" : ""}" data-level="B2">B2 · Trung cao cấp</button>
        </div>
        <span class="badge badge-teal">${filtered.length} bài nghe khả dụng</span>
      </div>
    `;

    if (!activeLesson) {
      root.innerHTML = `${filterBarHtml}<div id="sl-empty-slot"></div>`;
      renderEmpty(
        document.getElementById("sl-empty-slot"),
        "Không tìm thấy bài nghe nào phù hợp bộ lọc hiện tại."
      );
      bindFilterBar();
      return;
    }

    const topicName = state.topicsMap.get(String(activeLesson.topicId)) || "Tiếng Anh giao tiếp";
    const duration = Number(activeLesson.durationSec) || 95;
    const blanks = Array.isArray(activeLesson.blanks) ? activeLesson.blanks : [];
    const progressRatio = Math.min(1, state.elapsedSec / duration);
    const activeBars = Math.round(progressRatio * WAVE_HEIGHTS.length);
    const audioFileName = String(activeLesson.audioUrl || "lesson.mp3").split("/").pop();

    const otherLessonsHtml = filtered
      .map((l) => {
        const isAct = String(l.id) === String(activeLesson.id);
        return `
          <button type="button" class="sl-lesson-item ${isAct ? "is-active" : ""}" data-lesson-id="${l.id}">
            <div class="sl-lesson-top">
              <strong>${escapeHtml(l.title)}</strong>
              <span class="badge ${isAct ? "badge-amber" : "badge-teal"}">${escapeHtml(l.level)}</span>
            </div>
            <div class="text-caption sl-lesson-meta">
              ${formatSec(l.durationSec)} · ${(l.blanks || []).length} blanks: ${(l.blanks || []).join(", ")}
            </div>
          </button>
        `;
      })
      .join("");

    root.innerHTML = `
      ${filterBarHtml}

      <!-- Lesson Title Header -->
      <div class="sl-title-row">
        <div>
          <h1 class="text-h2">${escapeHtml(activeLesson.title)}</h1>
          <p class="text-caption mt-2">
            Chủ đề: <strong>${escapeHtml(topicName)}</strong> · Cấp độ <strong>CEFR ${escapeHtml(activeLesson.level)}</strong> · ${blanks.length} từ khóa trọng tâm
          </p>
        </div>
        <span class="badge badge-info">${blanks.length} chỗ trống cần điền</span>
      </div>

      <!-- Simulated Audio Player -->
      <section class="audio-player sl-player" aria-label="Trình phát audio luyện nghe">
        <button
          type="button"
          class="sl-play-btn"
          id="sl-play-toggle"
          aria-label="${state.isPlaying ? "Tạm dừng bài nghe" : "Phát bài nghe"}"
        >
          ${
            state.isPlaying
              ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`
              : `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="6 4 20 12 6 20 6 4"/></svg>`
          }
        </button>

        <div class="sl-player-mid">
          <div class="sl-player-caption">
            <span>${escapeHtml(audioFileName)} — ${escapeHtml(activeLesson.title)} (${formatSec(duration)})</span>
            <span id="sl-audio-time" class="sl-time-pill">${formatSec(state.elapsedSec)} / ${formatSec(duration)}</span>
          </div>
          <div class="audio-wave" id="sl-audio-wave" aria-hidden="true">
            ${WAVE_HEIGHTS.map(
              (h, i) => `<span class="${i < activeBars ? "active" : ""}" style="height:${h}%;"></span>`
            ).join("")}
          </div>
        </div>

        <div class="sl-speed-group" role="group" aria-label="Tốc độ phát">
          ${[0.75, 1.0, 1.25]
            .map(
              (sp) =>
                `<button type="button" class="sl-speed-btn ${state.playbackRate === sp ? "active" : ""}" data-speed="${sp}">${sp}x</button>`
            )
            .join("")}
        </div>
      </section>

      <!-- Lesson Content & Library -->
      <div class="bento-grid-main sl-workspace">
        <section class="card" aria-labelledby="sl-preview-title">
          <span class="badge badge-teal">NỘI DUNG BÀI NGHE</span>
          <h2 class="text-h3 mt-2" id="sl-preview-title">${escapeHtml(activeLesson.title)}</h2>
          <p class="text-body mt-4">“${escapeHtml(activeLesson.transcript)}”</p>
        </section>

        <aside class="sl-side-col">
          <section class="card" aria-labelledby="sl-other-lessons-title">
            <div class="card-header" style="margin-bottom:12px;">
              <h2 class="card-title" id="sl-other-lessons-title">Kho bài nghe (${filtered.length} bài)</h2>
            </div>
            <div class="sl-lessons-list" id="sl-lessons-list">
              ${otherLessonsHtml}
            </div>
          </section>
        </aside>
      </div>
    `;

    bindFilterBar();
    bindLessonEvents(activeLesson);
  }

  function bindFilterBar() {
    document.getElementById("sl-level-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-level]");
      if (!btn) return;
      state.filterLevel = btn.dataset.level || "ALL";
      ensureActiveLesson();
      renderPage();
    });
  }

  function bindLessonEvents(lesson) {
    document.getElementById("sl-play-toggle")?.addEventListener("click", () => togglePlayFull(lesson));

    document.querySelectorAll(".sl-speed-btn[data-speed]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.playbackRate = Number(btn.dataset.speed) || 1.0;
        showToast(`Đã đổi tốc độ phát thành ${state.playbackRate}x`, "success");
        if (state.isPlaying) {
          stopPlayback();
          togglePlayFull(lesson);
        } else {
          renderPage();
        }
      });
    });

    document.getElementById("sl-lessons-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-lesson-id]");
      if (!btn) return;
      selectLesson(btn.dataset.lessonId, true);
    });
  }

  async function loadListeningData() {
    renderLoading(root);
    try {
      const [lessons, topics] = await Promise.all([
        api.getAll("listeningLessons"),
        api.getAll("topics"),
      ]);

      state.lessons = (Array.isArray(lessons) ? lessons : []).filter((l) => l.status !== "archived");
      state.topicsMap = new Map(
        (Array.isArray(topics) ? topics : []).map((t) => [String(t.id), t.name])
      );

      if (state.lessons.length > 0) {
        state.activeLessonId = state.lessons[0].id;
      }

      renderPage();
    } catch (err) {
      console.error("Failed to load listening lessons:", err);
      renderError(root, loadListeningData);
    }
  }

  window.addEventListener("beforeunload", stopPlayback);
  loadListeningData();
}
