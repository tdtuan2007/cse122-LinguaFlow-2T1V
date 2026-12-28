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
  const SETTINGS_KEY = "linguaflow_settings";
  const DISTRACTORS = ["luggage", "schedule", "library", "journey", "notebook", "grammar"];
  const WAVE_HEIGHTS = [
    36, 62, 84, 52, 76, 95, 58, 40, 88, 70, 48, 82, 92, 64, 42, 74, 86, 54, 68, 56, 38, 66, 78, 46,
  ];

  function getDefaultAudioSpeed() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      const rate = Number(parsed?.audioSpeed);
      if ([0.75, 1, 1.25].includes(rate)) return rate;
    } catch {
      // Ignore malformed settings JSON
    }
    return 1.0;
  }

  function mapEngineRate(displayRate) {
    if (displayRate <= 0.8) return Math.max(0.45, Number((displayRate * 0.65).toFixed(2)));
    if (displayRate >= 1.2) return Number((displayRate * 1.12).toFixed(2));
    return displayRate;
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
    lessons: [],
    topicsMap: new Map(),
    filterLevel: "ALL",
    searchQuery: "",
    activeLessonId: null,
    showTranscript: true,
    playbackRate: getDefaultAudioSpeed(),
    isPlaying: false,
    elapsedSec: 0,
    activeSentenceIdx: 0,
    answers: {}, // { blankIdx: string }
    checked: false,
    lastResult: null, // { correct, total, score }
    focusedBlankIdx: 0,
  };

  let timerHandle = null;
  let speakTimer = null;
  let activeUtterance = null;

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

  function splitSentences(transcript = "") {
    const raw = String(transcript).match(/[^.!?]+[.!?]*/g) || [transcript];
    return raw.map((s) => s.trim()).filter(Boolean);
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
    if (speakTimer) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    activeUtterance = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function selectLesson(lessonId, shouldRender = true) {
    stopPlayback();
    state.activeLessonId = lessonId;
    state.elapsedSec = 0;
    state.activeSentenceIdx = 0;
    state.answers = {};
    state.checked = false;
    state.lastResult = null;
    state.focusedBlankIdx = 0;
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
      const voice = pickEnglishVoice();
      const utterance = new SpeechSynthesisUtterance(lesson.transcript);
      utterance.lang = voice?.lang || "en-US";
      if (voice) utterance.voice = voice;
      utterance.rate = mapEngineRate(state.playbackRate);
      utterance.onend = () => {
        if (state.isPlaying && activeUtterance === utterance) {
          stopPlayback();
          state.elapsedSec = duration;
          renderPage();
        }
      };
      activeUtterance = utterance;
      speakTimer = setTimeout(() => {
        speakTimer = null;
        if (state.isPlaying && activeUtterance === utterance) {
          window.speechSynthesis.speak(utterance);
        }
      }, 40);
    } else {
      showToast("Đang chạy chế độ audio mô phỏng (trình duyệt không hỗ trợ Speech API).", "success");
    }

    const sentences = splitSentences(lesson.transcript);
    timerHandle = setInterval(() => {
      state.elapsedSec = Math.min(duration, state.elapsedSec + state.playbackRate);
      if (sentences.length > 0) {
        state.activeSentenceIdx = Math.min(
          sentences.length - 1,
          Math.floor((state.elapsedSec / duration) * sentences.length)
        );
      }
      updateAudioUiTick(lesson);
      if (state.elapsedSec >= duration) {
        stopPlayback();
        renderPage();
      }
    }, 1000);
  }

  function speakSingleSentence(sentenceText, idx) {
    stopPlayback();
    state.activeSentenceIdx = idx;
    renderPage();

    if (!("speechSynthesis" in window)) {
      showToast("Trình duyệt không hỗ trợ Web Speech API.", "error");
      return;
    }
    window.speechSynthesis.cancel();
    const voice = pickEnglishVoice();
    const u = new SpeechSynthesisUtterance(sentenceText);
    u.lang = voice?.lang || "en-US";
    if (voice) u.voice = voice;
    u.rate = mapEngineRate(state.playbackRate);
    activeUtterance = u;
    speakTimer = setTimeout(() => {
      speakTimer = null;
      if (activeUtterance === u) {
        window.speechSynthesis.speak(u);
      }
    }, 40);
    showToast(`Đang đọc lại câu #${idx + 1} (${state.playbackRate}x)`, "success");
  }

  function buildPassageHtml(lesson) {
    const blanks = Array.isArray(lesson.blanks) ? lesson.blanks : [];
    let html = escapeHtml(lesson.transcript);

    blanks.forEach((word, idx) => {
      const escapedWord = escapeHtml(word);
      const regex = new RegExp(`\\b${escapedWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
      const val = state.answers[idx] || "";
      const isRight = state.checked && val.trim().toLowerCase() === String(word).trim().toLowerCase();
      const isWrong = state.checked && !isRight;
      const cls = `blank-input sl-blank ${isRight ? "is-correct" : ""} ${isWrong ? "is-wrong" : ""}`;

      const inputMarkup = `<span class="sl-blank-wrap"><input
        type="text"
        class="${cls}"
        data-blank-idx="${idx}"
        value="${escapeHtml(val)}"
        placeholder="(${idx + 1}) ..."
        aria-label="Chỗ trống số ${idx + 1}"
        ${state.checked ? "readonly" : ""}
      />${isRight ? `<span class="sl-blank-ok">✓</span>` : ""}${
        isWrong ? `<span class="sl-blank-ans">→ ${escapedWord}</span>` : ""
      }</span>`;

      html = html.replace(regex, inputMarkup);
    });

    return html;
  }

  function getWordBank(lesson) {
    const blanks = Array.isArray(lesson.blanks) ? lesson.blanks : [];
    const extra = DISTRACTORS[(Number(lesson.id) || 0) % DISTRACTORS.length];
    const pool = [...blanks];
    if (!pool.some((w) => w.toLowerCase() === extra.toLowerCase())) {
      pool.push(extra);
    }
    // Deterministic reorder so answers aren't always in strict 1-2-3 order
    return pool.slice().sort((a, b) => a.localeCompare(b));
  }

  async function checkBlanks(lesson) {
    const blanks = Array.isArray(lesson.blanks) ? lesson.blanks : [];
    if (blanks.length === 0) return;

    let correct = 0;
    blanks.forEach((expected, idx) => {
      const userVal = String(state.answers[idx] || "").trim().toLowerCase();
      if (userVal === String(expected).trim().toLowerCase()) {
        correct += 1;
      }
    });

    const score = Number(((correct / blanks.length) * 10).toFixed(1));
    state.checked = true;
    state.lastResult = { correct, total: blanks.length, score };

    // Auto-reveal transcript after checking so learner can compare immediately
    state.showTranscript = true;

    try {
      await api.create("progressLogs", {
        studentId: sessionUser.id,
        activityType: "listening",
        targetId: lesson.id,
        durationMinutes: Math.max(2, Math.round((Number(lesson.durationSec) || 90) / 30)),
        score,
        status: "completed",
        loggedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Failed to save listening progress log:", err);
    }

    showToast(
      correct === blanks.length
        ? `Xuất sắc! Bạn điền đúng ${correct}/${blanks.length} chỗ trống (${score}/10).`
        : `Bạn điền đúng ${correct}/${blanks.length} chỗ trống (${score}/10). Xem Transcript để đối chiếu nhé!`,
      correct === blanks.length ? "success" : "error"
    );

    renderPage();
  }

  function highlightTranscriptKeywords(sentence, blanks) {
    let out = escapeHtml(sentence);
    for (const w of blanks) {
      const esc = escapeHtml(w);
      const re = new RegExp(`\\b(${esc.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})\\b`, "gi");
      out = out.replace(re, `<mark class="sl-keyword-mark">$1</mark>`);
    }
    return out;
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
    const sentences = splitSentences(activeLesson.transcript);
    const wordBank = getWordBank(activeLesson);
    const progressRatio = Math.min(1, state.elapsedSec / duration);
    const activeBars = Math.round(progressRatio * WAVE_HEIGHTS.length);
    const audioFileName = String(activeLesson.audioUrl || "lesson.mp3").split("/").pop();

    const resultBadgeHtml = state.lastResult
      ? `<span class="badge ${state.lastResult.correct === state.lastResult.total ? "badge-success" : "badge-amber"}">
          Đúng ${state.lastResult.correct} / ${state.lastResult.total} chỗ trống (${state.lastResult.score}/10)
        </span>`
      : `<span class="badge badge-info">${blanks.length} chỗ trống cần điền</span>`;

    const transcriptHtml = state.showTranscript
      ? sentences
          .map((sentence, idx) => {
            const stamp = formatSec(Math.round((duration / Math.max(1, sentences.length)) * idx));
            const isCur = idx === state.activeSentenceIdx;
            return `
              <article class="sl-sentence-card ${isCur ? "is-active" : ""}">
                <div class="sl-sentence-head">
                  <span class="badge ${isCur ? "badge-teal" : "badge-neutral"}">
                    ${stamp} · Câu ${idx + 1}${isCur && state.isPlaying ? " (Đang phát)" : ""}
                  </span>
                  <button type="button" class="btn btn-secondary btn-sm sl-replay-btn" data-sentence-idx="${idx}">
                    ↻ Nghe lại câu
                  </button>
                </div>
                <p class="text-body sl-sentence-en">“${highlightTranscriptKeywords(sentence, blanks)}”</p>
              </article>
            `;
          })
          .join("")
      : `
        <div class="lf-state lf-empty" style="padding:26px 18px;">
          <p class="text-body text-muted">
            Transcript đang được ẩn để bạn tự luyện nghe chủ động.
          </p>
          <button type="button" class="btn btn-secondary btn-sm mt-2" id="sl-reveal-transcript-btn">
            Bật Transcript đối chiếu
          </button>
        </div>
      `;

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
            Chủ đề: <strong>${escapeHtml(topicName)}</strong> · Cấp độ <strong>CEFR ${escapeHtml(activeLesson.level)}</strong> · Nghe audio mô phỏng, điền ${blanks.length} từ còn thiếu &amp; đối chiếu Transcript
          </p>
        </div>
        ${resultBadgeHtml}
      </div>

      <!-- Simulated Audio Player (Dark Forest matching Figma) -->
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

        <label class="sl-transcript-toggle">
          <span>Hiện Transcript</span>
          <span class="toggle-switch">
            <input type="checkbox" id="sl-transcript-checkbox" ${state.showTranscript ? "checked" : ""} />
            <span class="toggle-slider"></span>
          </span>
        </label>
      </section>

      <!-- 2-Column Main Workspace -->
      <div class="bento-grid-main sl-workspace">
        <!-- Left: Fill-in-the-blank Exercise -->
        <section class="card" aria-labelledby="sl-blanks-title">
          <span class="badge badge-teal">BÀI TẬP ĐIỀN TỪ CHỖ TRỐNG (BLANKS)</span>
          <h2 class="text-h3 mt-2" id="sl-blanks-title">Nghe đoạn hội thoại và điền ${blanks.length} từ còn thiếu:</h2>

          <div class="sl-passage-box" id="sl-passage-box">
            “${buildPassageHtml(activeLesson)}”
          </div>

          <div class="sl-wordbank-wrap">
            <div class="text-caption" style="font-weight:700;margin-bottom:8px;">
              Gợi ý từ khóa (Chạm để điền nhanh vào ô đang chọn):
            </div>
            <div class="chip-group" id="sl-wordbank">
              ${wordBank
                .map((word) => {
                  const used = Object.values(state.answers).some(
                    (v) => String(v || "").trim().toLowerCase() === word.toLowerCase()
                  );
                  return `<button type="button" class="chip ${used ? "active" : ""}" data-word="${escapeHtml(word)}" ${state.checked ? "disabled" : ""}>${escapeHtml(word)}</button>`;
                })
                .join("")}
            </div>
          </div>

          <div class="sl-action-row">
            <button type="button" class="btn btn-primary" id="sl-btn-check" ${state.checked ? "disabled" : ""}>
              Kiểm tra đáp án điền từ
            </button>
            <button type="button" class="btn btn-secondary" id="sl-btn-reset">
              Làm lại từ đầu
            </button>
          </div>
        </section>

        <!-- Right: Transcript + Other Lessons -->
        <aside class="sl-side-col">
          <section class="card" aria-labelledby="sl-transcript-title">
            <div class="card-header">
              <h2 class="card-title" id="sl-transcript-title">Transcript đối chiếu &amp; Nghe lại từng câu</h2>
              <span class="badge ${state.showTranscript ? "badge-success" : "badge-neutral"}">
                ${state.showTranscript ? "Đang bật" : "Đang ẩn"}
              </span>
            </div>
            <div class="sl-sentences-list" id="sl-sentences-list">
              ${transcriptHtml}
            </div>
          </section>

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
    bindLessonEvents(activeLesson, sentences);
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

  function bindLessonEvents(lesson, sentences) {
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

    document.getElementById("sl-transcript-checkbox")?.addEventListener("change", (e) => {
      state.showTranscript = Boolean(e.target.checked);
      renderPage();
    });

    document.getElementById("sl-reveal-transcript-btn")?.addEventListener("click", () => {
      state.showTranscript = true;
      renderPage();
    });

    document.querySelectorAll(".sl-blank[data-blank-idx]").forEach((inp) => {
      const idx = Number(inp.dataset.blankIdx);
      inp.addEventListener("focus", () => {
        state.focusedBlankIdx = idx;
      });
      inp.addEventListener("input", (e) => {
        state.answers[idx] = e.target.value;
      });
    });

    document.getElementById("sl-wordbank")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-word]");
      if (!btn || state.checked) return;
      const word = btn.dataset.word || "";
      const blanks = lesson.blanks || [];
      let targetIdx = state.focusedBlankIdx;
      if (
        targetIdx === undefined ||
        targetIdx >= blanks.length ||
        String(state.answers[targetIdx] || "").trim() !== ""
      ) {
        const firstEmpty = blanks.findIndex((_, i) => !String(state.answers[i] || "").trim());
        targetIdx = firstEmpty !== -1 ? firstEmpty : 0;
      }
      state.answers[targetIdx] = word;
      state.focusedBlankIdx = Math.min(blanks.length - 1, targetIdx + 1);
      renderPage();
    });

    document.getElementById("sl-btn-check")?.addEventListener("click", () => checkBlanks(lesson));
    document.getElementById("sl-btn-reset")?.addEventListener("click", () => {
      state.answers = {};
      state.checked = false;
      state.lastResult = null;
      state.focusedBlankIdx = 0;
      renderPage();
    });

    document.getElementById("sl-sentences-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-sentence-idx]");
      if (!btn) return;
      const idx = Number(btn.dataset.sentenceIdx) || 0;
      if (sentences[idx]) {
        speakSingleSentence(sentences[idx], idx);
      }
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
