/* ==========================================================================
   LinguaFlow — Student Submission & Feedback Module (js/modules/student-submission.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-07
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
  const TYPE_META = {
    writing: { label: "Bài Viết (Writing)", badge: "badge-teal" },
    speaking: { label: "Bài Nói (Speaking)", badge: "badge-amber" },
    vocab: { label: "Từ vựng (Vocab)", badge: "badge-info" },
  };

  const WAVE_HEIGHTS = [30, 58, 84, 46, 74, 92, 54, 38, 86, 68, 44, 78, 90, 60, 40, 72, 82, 50];

  const state = {
    assignments: [],
    mySubmissions: [],
    topicsMap: new Map(),
    teachersMap: new Map(),
    filterStatus: "ALL", // ALL | not_submitted | pending | graded | closed
    searchQuery: "",
    selectedAssignmentId: null,
    isEditingPending: false,
    isRecording: false,
    isPlayingPreview: false,
    recordSec: 0,
    recordedAudioUrl: "",
    draftContent: "",
    isSubmitting: false,
  };

  let recordTimer = null;
  let previewTimer = null;
  let speakTimer = null;
  let activeUtterance = null;

  function getDefaultSpeechRate() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      const rate = Number(parsed?.audioSpeed);
      if (Number.isFinite(rate) && rate >= 0.5 && rate <= 2.0) {
        return rate;
      }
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

  renderAppShell({
    role: "student",
    activePage: "student-submission",
    pageTitle: "Nộp bài Nói / Viết & Phản hồi GV",
    pageSubtitle: "Gửi bài viết hoặc ghi âm mô phỏng theo bài tập được giao · Xem điểm & nhận xét chi tiết",
    searchPlaceholder: "Tìm bài tập theo tiêu đề, kỹ năng, cấp độ...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      ensureSelectedAssignment();
      renderPage();
    },
  });

  const root = document.getElementById("student-submission-root");

  function escapeHtml(value = "") {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDateVi(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function countWords(text = "") {
    return String(text).trim().split(/\s+/).filter(Boolean).length;
  }

  function stopPreviewAudio() {
    if (previewTimer) {
      clearTimeout(previewTimer);
      previewTimer = null;
    }
    if (speakTimer) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    activeUtterance = null;
    state.isPlayingPreview = false;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  function playAudioPreview(audioUrl, scriptText = "") {
    if (state.isPlayingPreview) {
      stopPreviewAudio();
      renderPage();
      return;
    }
    stopRecording(false);
    state.isPlayingPreview = true;
    renderPage();

    const fileName = String(audioUrl || "recording.mp3").split("/").pop();
    const spoken = String(scriptText || "").trim() || "Audio recording preview ready for submission.";
    const displayRate = getDefaultSpeechRate();
    const engineRate = displayRate <= 0.8 ? Math.max(0.45, Number((displayRate * 0.65).toFixed(2))) : displayRate;
    showToast(`Đang nghe lại tệp ${fileName} (${displayRate}x)...`, "success");

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const voice = pickEnglishVoice();
      const u = new SpeechSynthesisUtterance(spoken);
      u.lang = voice?.lang || "en-US";
      if (voice) u.voice = voice;
      u.rate = engineRate;
      u.onend = () => {
        if (activeUtterance === u) {
          stopPreviewAudio();
          renderPage();
        }
      };
      u.onerror = () => {
        if (activeUtterance === u) {
          stopPreviewAudio();
          renderPage();
        }
      };
      activeUtterance = u;
      speakTimer = setTimeout(() => {
        speakTimer = null;
        if (state.isPlayingPreview && activeUtterance === u) {
          window.speechSynthesis.speak(u);
        }
      }, 40);
    } else {
      previewTimer = setTimeout(() => {
        stopPreviewAudio();
        renderPage();
      }, 3000);
    }
  }

  function stopRecording(saveFile = false, assignmentId = null) {
    if (recordTimer) {
      clearInterval(recordTimer);
      recordTimer = null;
    }
    if (state.isRecording && saveFile) {
      const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
      state.recordedAudioUrl = `assets/audio/sub-sv${sessionUser.id}-asg${assignmentId || "rec"}-${stamp}.mp3`;
      showToast(`Đã ghi âm xong (${formatSec(state.recordSec)})! Sẵn sàng nộp bài.`, "success");
    }
    state.isRecording = false;
  }

  function getEnrichedAssignments() {
    const subMap = new Map();
    for (const s of state.mySubmissions) {
      subMap.set(String(s.assignmentId), s);
    }

    return state.assignments
      .filter((a) => a.status !== "archived")
      .map((a) => {
        const sub = subMap.get(String(a.id)) || null;
        let derivedStatus = "not_submitted";
        if (sub) {
          derivedStatus = sub.status || "pending";
        } else if (a.status === "closed") {
          derivedStatus = "closed";
        }
        return {
          ...a,
          submission: sub,
          derivedStatus,
          teacherName: state.teachersMap.get(String(a.teacherId)) || "Giảng viên lớp",
          topicName: state.topicsMap.get(String(a.topicId)) || "Chủ đề tổng hợp",
        };
      });
  }

  function getFilteredAssignments() {
    return getEnrichedAssignments().filter((item) => {
      if (state.filterStatus !== "ALL" && item.derivedStatus !== state.filterStatus) {
        return false;
      }
      if (state.searchQuery) {
        const hay = `${item.title} ${item.type} ${item.level} ${item.topicName} ${item.teacherName}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });
  }

  function ensureSelectedAssignment() {
    const list = getFilteredAssignments();
    if (list.length === 0) {
      state.selectedAssignmentId = null;
      return;
    }
    if (!list.some((a) => String(a.id) === String(state.selectedAssignmentId))) {
      selectAssignment(list[0].id, false);
    }
  }

  function selectAssignment(id, shouldRender = true) {
    stopRecording(false);
    stopPreviewAudio();
    state.selectedAssignmentId = id;
    state.isEditingPending = false;
    state.recordSec = 0;
    const target = getEnrichedAssignments().find((a) => String(a.id) === String(id));
    state.draftContent = target?.submission?.content || "";
    state.recordedAudioUrl = target?.submission?.audioUrl || "";
    if (shouldRender) renderPage();
  }

  function renderStatusBadge(item) {
    if (item.derivedStatus === "graded") {
      return `<span class="badge badge-success">Đã chấm · ${item.submission?.score ?? "—"}/10</span>`;
    }
    if (item.derivedStatus === "pending") {
      return `<span class="badge badge-amber">Chờ chấm</span>`;
    }
    if (item.derivedStatus === "closed") {
      return `<span class="badge badge-neutral">Đã đóng</span>`;
    }
    return `<span class="badge badge-info">Chưa nộp</span>`;
  }

  function renderDetailPanel(item) {
    if (!item) {
      return `<div class="lf-state lf-empty">Chọn một bài tập ở cột bên trái để xem chi tiết hoặc nộp bài.</div>`;
    }

    const tMeta = TYPE_META[item.type] || { label: item.type, badge: "badge-neutral" };
    const sub = item.submission;
    const isSpeaking = item.type === "speaking";

    const headerHtml = `
      <div class="ss-detail-head">
        <div class="flex items-center gap-2" style="flex-wrap:wrap;margin-bottom:8px;">
          <span class="badge ${tMeta.badge}">${escapeHtml(tMeta.label)}</span>
          <span class="badge badge-neutral">CEFR ${escapeHtml(item.level || "B1")}</span>
          ${renderStatusBadge(item)}
        </div>
        <h2 class="text-h3">${escapeHtml(item.title)}</h2>
        <p class="text-caption mt-2">
          Giảng viên giao bài: <strong>${escapeHtml(item.teacherName)}</strong> · Chủ đề: <strong>${escapeHtml(item.topicName)}</strong> · Hạn nộp: <strong>${formatDateVi(item.dueDate)}</strong>
        </p>
      </div>
    `;

    // Case 1: Graded — show Score + Teacher Feedback
    if (item.derivedStatus === "graded" && sub) {
      return `
        ${headerHtml}
        <div class="ss-score-banner">
          <div>
            <span class="badge badge-success">ĐÃ CHẤM ĐIỂM</span>
            <p class="text-caption mt-2">Chấm ngày ${formatDateVi(sub.gradedAt || sub.updatedAt)} · Nộp ngày ${formatDateVi(sub.submittedAt || sub.createdAt)}</p>
          </div>
          <div class="ss-score-val">${sub.score}<span>/10</span></div>
        </div>

        <div class="ss-submitted-box">
          <div class="text-caption" style="font-weight:800;text-transform:uppercase;margin-bottom:6px;">
            Bài nộp của bạn
          </div>
          ${
            sub.audioUrl
              ? `<div class="ss-audio-preview-row">
                  <span>🎙 Tệp ghi âm: <code>${escapeHtml(sub.audioUrl)}</code></span>
                  <button type="button" class="btn btn-secondary btn-sm" id="ss-btn-play-submitted">
                    ${state.isPlayingPreview ? "⏹ Dừng phát" : "▶ Nghe lại .mp3"}
                  </button>
                </div>`
              : ""
          }
          <p class="text-body">“${escapeHtml(sub.content)}”</p>
        </div>

        <div class="ss-feedback-box">
          <div class="text-caption" style="font-weight:800;text-transform:uppercase;color:var(--color-primary);margin-bottom:6px;">
            Phản hồi từ GV ${escapeHtml(item.teacherName)}
          </div>
          <p class="text-body" style="font-weight:600;">
            ${escapeHtml(sub.feedback || "Giảng viên chưa để lại nhận xét chi tiết.")}
          </p>
        </div>
      `;
    }

    // Case 2: Pending (not currently editing)
    if (item.derivedStatus === "pending" && sub && !state.isEditingPending) {
      return `
        ${headerHtml}
        <div class="alert alert-warning">
          ⏳ Bài làm của bạn đã được gửi ngày ${formatDateVi(sub.submittedAt || sub.createdAt)} và đang chờ Giảng viên chấm điểm.
        </div>

        <div class="ss-submitted-box">
          <div class="text-caption" style="font-weight:800;text-transform:uppercase;margin-bottom:6px;">
            Nội dung bạn đã nộp
          </div>
          ${
            sub.audioUrl
              ? `<div class="ss-audio-preview-row">
                  <span>🎙 Tệp ghi âm đính kèm: <code>${escapeHtml(sub.audioUrl)}</code></span>
                  <button type="button" class="btn btn-secondary btn-sm" id="ss-btn-play-submitted">
                    ${state.isPlayingPreview ? "⏹ Dừng phát" : "▶ Nghe lại .mp3"}
                  </button>
                </div>`
              : ""
          }
          <p class="text-body">${escapeHtml(sub.content)}</p>
        </div>

        <div class="flex gap-2 mt-4" style="flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" id="ss-btn-edit-pending">
            Chỉnh sửa lại bài nộp
          </button>
        </div>
      `;
    }

    // Case 3: Closed & not submitted
    if (item.derivedStatus === "closed") {
      return `
        ${headerHtml}
        <div class="alert alert-danger">
          Bài tập này đã đóng vào ngày ${formatDateVi(item.dueDate)}. Bạn không thể nộp bài mới cho nhiệm vụ đã kết thúc.
        </div>
      `;
    }

    // Case 4: Open submission composer (or editing a pending submission)
    const words = countWords(state.draftContent);
    const activeWaveCount = state.isRecording
      ? (state.recordSec % WAVE_HEIGHTS.length) + 1
      : state.isPlayingPreview
        ? WAVE_HEIGHTS.length
        : state.recordedAudioUrl
          ? Math.round(WAVE_HEIGHTS.length * 0.65)
          : 0;

    const recorderBlock = isSpeaking
      ? `
        <div class="ss-recorder-box">
          <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;">
            <div>
              <strong style="color:var(--color-ink);">Thanh ghi âm Waveform mô phỏng (Bài Nói)</strong>
              <p class="text-caption">Ghi âm trực tiếp, nghe lại tệp .mp3 hoặc chọn file audio từ máy</p>
            </div>
            <span class="badge ${state.isRecording ? "badge-danger" : "badge-teal"}" id="ss-rec-timer">
              ${state.isRecording ? `● Đang ghi ${formatSec(state.recordSec)}` : state.isPlayingPreview ? "▶ Đang phát lại .mp3" : state.recordedAudioUrl ? "✓ Đã có tệp .mp3" : "Sẵn sàng 00:00"}
            </span>
          </div>

          <div class="ss-wave-shell ${state.isRecording || state.isPlayingPreview ? "is-live" : ""}" aria-hidden="true">
            <div class="audio-wave" id="ss-rec-wave">
              ${WAVE_HEIGHTS.map(
                (h, i) => `<span class="${i < activeWaveCount ? "active" : ""}" style="height:${h}%;"></span>`
              ).join("")}
            </div>
          </div>

          <div class="ss-rec-controls mt-4">
            <button
              type="button"
              class="btn ${state.isRecording ? "btn-danger" : "btn-primary"} btn-sm"
              id="ss-btn-record"
            >
              ${state.isRecording ? "⏹ Dừng ghi âm & Lưu .mp3" : "🎙 Ghi âm mô phỏng"}
            </button>

            <button
              type="button"
              class="btn btn-accent btn-sm"
              id="ss-btn-play-rec"
              ${!state.recordedAudioUrl || state.isRecording ? "disabled" : ""}
            >
              ${state.isPlayingPreview ? "⏹ Dừng nghe lại" : "▶ Nghe lại tệp .mp3"}
            </button>

            <label class="btn btn-secondary btn-sm" style="cursor:pointer;">
              📁 Chọn tệp .mp3
              <input type="file" id="ss-audio-file" accept="audio/*" style="display:none;" />
            </label>
          </div>

          ${
            state.recordedAudioUrl
              ? `<div class="text-caption mt-2" style="color:var(--color-primary);font-weight:700;">
                  Tệp đính kèm hiện tại: <code>${escapeHtml(state.recordedAudioUrl)}</code>
                </div>`
              : ""
          }
          <div class="form-error" id="ss-err-audio" role="alert"></div>
        </div>
      `
      : "";

    return `
      ${headerHtml}
      <form id="ss-submit-form" novalidate>
        ${recorderBlock}

        <div class="form-group mt-4">
          <div class="flex items-center justify-between gap-2" style="margin-bottom:6px;">
            <label class="form-label" for="ss-content" style="margin-bottom:0;">
              ${isSpeaking ? "Tóm tắt / Script bài nói của bạn *" : "Nội dung bài viết / bài làm của bạn *"}
            </label>
            <span class="text-caption" id="ss-word-counter">Số từ: <strong>${words}</strong> từ</span>
          </div>
          <textarea
            id="ss-content"
            class="form-textarea ss-textarea"
            rows="6"
            placeholder="${
              isSpeaking
                ? "Nhập nội dung tóm tắt hoặc kịch bản bài nói Tiếng Anh của bạn (tối thiểu 20 ký tự)..."
                : "Nhập đoạn văn Tiếng Anh của bạn tại đây (tối thiểu 20 ký tự)..."
            }"
          >${escapeHtml(state.draftContent)}</textarea>
          <div class="form-error" id="ss-err-content" role="alert"></div>
        </div>

        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button type="submit" class="btn btn-primary" id="ss-btn-submit" ${state.isSubmitting ? "disabled" : ""}>
            ${state.isEditingPending ? "Lưu cập nhật bài nộp" : "Gửi bài nộp cho Giảng viên"}
          </button>
          ${
            state.isEditingPending
              ? `<button type="button" class="btn btn-ghost" id="ss-btn-cancel-edit">Hủy chỉnh sửa</button>`
              : `<button type="button" class="btn btn-secondary" id="ss-btn-clear">Xóa nháp</button>`
          }
        </div>
      </form>
    `;
  }

  function renderPage() {
    const all = getEnrichedAssignments();
    const filtered = getFilteredAssignments();
    const selected =
      filtered.find((a) => String(a.id) === String(state.selectedAssignmentId)) || filtered[0] || null;
    if (selected) {
      state.selectedAssignmentId = selected.id;
    }

    const counts = {
      ALL: all.length,
      not_submitted: all.filter((a) => a.derivedStatus === "not_submitted").length,
      pending: all.filter((a) => a.derivedStatus === "pending").length,
      graded: all.filter((a) => a.derivedStatus === "graded").length,
      closed: all.filter((a) => a.derivedStatus === "closed").length,
    };

    const listHtml =
      filtered.length > 0
        ? filtered
            .map((item) => {
              const isAct = selected && String(item.id) === String(selected.id);
              const tMeta = TYPE_META[item.type] || { label: item.type, badge: "badge-neutral" };
              return `
                <button type="button" class="ss-asg-item ${isAct ? "is-active" : ""}" data-asg-id="${item.id}">
                  <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;">
                    <span class="badge ${tMeta.badge}">${escapeHtml(item.type.toUpperCase())} · ${escapeHtml(item.level)}</span>
                    ${renderStatusBadge(item)}
                  </div>
                  <div class="ss-asg-item-title">${escapeHtml(item.title)}</div>
                  <div class="text-caption">
                    Hạn nộp: ${formatDateVi(item.dueDate)} · GV ${escapeHtml(item.teacherName)}
                  </div>
                </button>
              `;
            })
            .join("")
        : `<div id="ss-empty-list"></div>`;

    root.innerHTML = `
      <div class="filter-bar">
        <div class="chip-group" id="ss-status-filters" role="group" aria-label="Lọc trạng thái bài tập">
          <button type="button" class="chip ${state.filterStatus === "ALL" ? "active" : ""}" data-status="ALL">Tất cả (${counts.ALL})</button>
          <button type="button" class="chip ${state.filterStatus === "not_submitted" ? "active" : ""}" data-status="not_submitted">Chưa nộp (${counts.not_submitted})</button>
          <button type="button" class="chip ${state.filterStatus === "pending" ? "active" : ""}" data-status="pending">Chờ chấm (${counts.pending})</button>
          <button type="button" class="chip ${state.filterStatus === "graded" ? "active" : ""}" data-status="graded">Đã chấm (${counts.graded})</button>
          <button type="button" class="chip ${state.filterStatus === "closed" ? "active" : ""}" data-status="closed">Đã đóng (${counts.closed})</button>
        </div>
      </div>

      <div class="bento-grid-main ss-workspace">
        <section class="card ss-list-card" aria-label="Danh sách bài tập được giao">
          <div class="card-header" style="margin-bottom:12px;">
            <h2 class="card-title">Danh sách bài tập (${filtered.length})</h2>
          </div>
          <div class="ss-asg-list" id="ss-asg-list">
            ${listHtml}
          </div>
        </section>

        <section class="card ss-detail-card" aria-label="Chi tiết bài tập và nộp bài">
          ${renderDetailPanel(selected)}
        </section>
      </div>
    `;

    const emptySlot = document.getElementById("ss-empty-list");
    if (emptySlot) {
      renderEmpty(emptySlot, "Không có bài tập nào thuộc mục lọc này.");
    }

    document.getElementById("ss-status-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-status]");
      if (!btn) return;
      state.filterStatus = btn.dataset.status || "ALL";
      ensureSelectedAssignment();
      renderPage();
    });

    document.getElementById("ss-asg-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-asg-id]");
      if (!btn) return;
      selectAssignment(btn.dataset.asgId, true);
    });

    if (!selected) return;

    document.getElementById("ss-btn-edit-pending")?.addEventListener("click", () => {
      state.isEditingPending = true;
      state.draftContent = selected.submission?.content || "";
      state.recordedAudioUrl = selected.submission?.audioUrl || "";
      renderPage();
    });

    document.getElementById("ss-btn-cancel-edit")?.addEventListener("click", () => {
      stopRecording(false);
      state.isEditingPending = false;
      renderPage();
    });

    document.getElementById("ss-btn-clear")?.addEventListener("click", () => {
      stopRecording(false);
      state.draftContent = "";
      state.recordedAudioUrl = "";
      state.recordSec = 0;
      renderPage();
    });

    const contentEl = document.getElementById("ss-content");
    if (contentEl) {
      contentEl.addEventListener("input", (e) => {
        state.draftContent = e.target.value;
        const counter = document.getElementById("ss-word-counter");
        if (counter) {
          counter.innerHTML = `Số từ: <strong>${countWords(state.draftContent)}</strong> từ`;
        }
        contentEl.classList.remove("is-invalid");
        const err = document.getElementById("ss-err-content");
        if (err) err.textContent = "";
      });
    }

    document.getElementById("ss-btn-play-submitted")?.addEventListener("click", () => {
      playAudioPreview(selected.submission?.audioUrl, selected.submission?.content);
    });

    document.getElementById("ss-btn-play-rec")?.addEventListener("click", () => {
      playAudioPreview(state.recordedAudioUrl, state.draftContent);
    });

    document.getElementById("ss-btn-record")?.addEventListener("click", () => {
      if (state.isRecording) {
        stopRecording(true, selected.id);
        renderPage();
      } else {
        stopPreviewAudio();
        state.isRecording = true;
        state.recordSec = 0;
        renderPage();
        recordTimer = setInterval(() => {
          state.recordSec += 1;
          const badge = document.getElementById("ss-rec-timer");
          if (badge) badge.textContent = `● Đang ghi ${formatSec(state.recordSec)}`;
          const activeCount = (state.recordSec % WAVE_HEIGHTS.length) + 1;
          document.querySelectorAll("#ss-rec-wave span").forEach((bar, i) => {
            bar.classList.toggle("active", i < activeCount);
          });
        }, 1000);
      }
    });

    document.getElementById("ss-audio-file")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      stopRecording(false);
      state.recordedAudioUrl = `assets/audio/${file.name}`;
      showToast(`Đã chọn file âm thanh: ${file.name}`, "success");
      renderPage();
    });

    document.getElementById("ss-submit-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (state.isSubmitting) return;

      if (state.isRecording) {
        stopRecording(true, selected.id);
      }

      const textVal = String(state.draftContent || "").trim();
      const errContent = document.getElementById("ss-err-content");
      const errAudio = document.getElementById("ss-err-audio");
      const textarea = document.getElementById("ss-content");
      let valid = true;

      if (textVal.length < 20) {
        textarea?.classList.add("is-invalid");
        if (errContent) errContent.textContent = "Nội dung bài làm phải có ít nhất 20 ký tự.";
        valid = false;
      } else {
        textarea?.classList.remove("is-invalid");
        if (errContent) errContent.textContent = "";
      }

      if (selected.type === "speaking" && !state.recordedAudioUrl) {
        if (errAudio) errAudio.textContent = "Bài Nói cần ghi âm mô phỏng hoặc chọn 1 file audio đính kèm.";
        valid = false;
      } else if (errAudio) {
        errAudio.textContent = "";
      }

      if (!valid) {
        showToast("Vui lòng hoàn thiện đầy đủ nội dung trước khi nộp bài.", "error");
        return;
      }

      state.isSubmitting = true;
      const submitBtn = document.getElementById("ss-btn-submit");
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Đang gửi bài nộp...";
      }

      const nowIso = new Date().toISOString();

      try {
        if (state.isEditingPending && selected.submission) {
          const updated = await api.update("submissions", selected.submission.id, {
            content: textVal,
            audioUrl: state.recordedAudioUrl || "",
            submittedAt: nowIso,
          });
          const idx = state.mySubmissions.findIndex(
            (s) => String(s.id) === String(selected.submission.id)
          );
          if (idx !== -1) {
            state.mySubmissions[idx] = { ...state.mySubmissions[idx], ...(updated || {}), content: textVal, audioUrl: state.recordedAudioUrl || "" };
          }
          state.isEditingPending = false;
          showToast("Đã cập nhật bài nộp thành công!", "success");
        } else {
          const created = await api.create("submissions", {
            assignmentId: selected.id,
            studentId: sessionUser.id,
            content: textVal,
            audioUrl: state.recordedAudioUrl || "",
            score: null,
            feedback: "",
            status: "pending",
            submittedAt: nowIso,
            gradedAt: null,
          });
          state.mySubmissions.push(created);

          await api.create("progressLogs", {
            studentId: sessionUser.id,
            activityType: "submission",
            targetId: selected.id,
            durationMinutes: 15,
            score: null,
            status: "completed",
            loggedAt: nowIso,
          });

          showToast("Nộp bài thành công! Đang chờ Giảng viên chấm.", "success");
        }
      } catch (err) {
        console.error("Failed to submit assignment:", err);
        showToast("Không thể gửi bài nộp lúc này. Vui lòng thử lại.", "error");
      } finally {
        state.isSubmitting = false;
        renderPage();
      }
    });
  }

  async function loadSubmissions() {
    renderLoading(root);
    try {
      const [assignments, submissions, topics, users] = await Promise.all([
        api.getAll("assignments"),
        api.getAll("submissions"),
        api.getAll("topics"),
        api.getAll("users"),
      ]);

      state.assignments = Array.isArray(assignments) ? assignments : [];
      state.mySubmissions = (Array.isArray(submissions) ? submissions : []).filter(
        (s) => String(s.studentId) === String(sessionUser.id)
      );
      state.topicsMap = new Map(
        (Array.isArray(topics) ? topics : []).map((t) => [String(t.id), t.name])
      );
      state.teachersMap = new Map(
        (Array.isArray(users) ? users : [])
          .filter((u) => u.role === "teacher")
          .map((u) => [String(u.id), u.name])
      );

      if (state.assignments.length > 0) {
        selectAssignment(state.assignments[0].id, false);
      }
      renderPage();
    } catch (err) {
      console.error("Failed to load student submissions:", err);
      renderError(root, loadSubmissions);
    }
  }

  window.addEventListener("beforeunload", () => {
    stopRecording(false);
    stopPreviewAudio();
  });
  loadSubmissions();
}
