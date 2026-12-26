import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell, getInitials } from "./layout.js";

const RUBRIC_CRITERIA = [
  { label: "Bố cục rõ ràng, đủ ý chính", note: "Bố cục rõ ràng, trình bày đủ các ý chính theo yêu cầu." },
  { label: "Từ vựng đúng chủ đề", note: "Sử dụng từ vựng phù hợp với chủ đề và cấp độ CEFR." },
  { label: "Phát âm & ngữ điệu tốt", note: "Phát âm rõ ràng, ngữ điệu tự nhiên và dễ nghe." },
  { label: "Cần chú ý âm cuối /s/, /ed/", note: "Cần chú ý phát âm rõ hơn các âm cuối /s/ và /ed/." },
  { label: "Cần mở rộng thêm ví dụ", note: "Nên bổ sung thêm 2–3 câu ví dụ thực tế để bài thuyết phục hơn." },
];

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

  const params = new URLSearchParams(window.location.search);
  const initialSubmissionId = params.get("submissionId");
  const initialAssignmentId = params.get("assignmentId");

  const state = {
    submissions: [],
    users: [],
    assignments: [],
    selectedSubId: initialSubmissionId,
    filterStatus: "ALL", // "ALL" | "pending" | "graded"
    filterAssignmentId: initialAssignmentId || "ALL",
    searchQuery: "",
    isPlayingAudio: false,
    audioTimer: null,
    audioProgress: 0,
  };

  renderAppShell({
    role: "teacher",
    activePage: "teacher-grading",
    pageTitle: "Chấm bài & Nhận xét",
    pageSubtitle: "Chấm điểm bài nói, bài viết và gửi nhận xét cho sinh viên",
    searchPlaceholder: "Tìm bài nộp theo tên SV hoặc tên bài tập...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      renderQueue();
    },
  });

  const root = document.getElementById("teacher-grading-root");

  async function loadData() {
    renderLoading(root);
    try {
      const [submissions, users, assignments] = await Promise.all([
        api.getAll("submissions"),
        api.getAll("users"),
        api.getAll("assignments"),
      ]);

      state.submissions = submissions;
      state.users = users;
      state.assignments = assignments;

      if (!state.selectedSubId || !submissions.some((s) => String(s.id) === String(state.selectedSubId))) {
        const firstPending = submissions.find((s) => s.status === "pending") || submissions[0];
        state.selectedSubId = firstPending ? firstPending.id : null;
      }

      renderPage();
    } catch {
      renderError(root, loadData);
    }
  }

  function getStudent(id) {
    return state.users.find((u) => String(u.id) === String(id)) || { name: `SV #${id}`, level: "B1", email: "" };
  }

  function getAssignment(id) {
    return (
      state.assignments.find((a) => String(a.id) === String(id)) || {
        title: `Bài tập #${id}`,
        type: "writing",
        level: "B1",
      }
    );
  }

  function stopAudioSimulation() {
    if (state.audioTimer) {
      clearInterval(state.audioTimer);
      state.audioTimer = null;
    }
    if (speakTimer) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    activeUtterance = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    state.isPlayingAudio = false;
  }

  function renderPage() {
    stopAudioSimulation();
    const total = state.submissions.length;
    const pendingList = state.submissions.filter((s) => s.status === "pending");
    const gradedList = state.submissions.filter((s) => s.status === "graded");
    const avgGraded =
      gradedList.length > 0
        ? (
            gradedList.reduce((sum, s) => sum + (Number(s.score) || 0), 0) / gradedList.length
          ).toFixed(1)
        : "0.0";

    root.innerHTML = `
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <h1 class="text-h2" style="color:#ffffff;">
            Chấm bài Nói / Viết &amp; Gửi Nhận xét
          </h1>
          <p>
            Xem bài viết và nghe bản ghi âm của sinh viên, đánh giá nhanh theo tiêu chí, chấm điểm thang 10 và gửi nhận xét chi tiết.
          </p>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Thống kê chấm bài">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tổng bài nộp</div>
            <div class="kpi-value" style="color:var(--color-primary);white-space:nowrap;">${total} bài</div>
            <div class="kpi-meta">Từ toàn bộ sinh viên trong lớp</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">📥</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Đang chờ chấm</div>
            <div class="kpi-value" style="color:var(--color-accent-hover);white-space:nowrap;">${pendingList.length} bài</div>
            <div class="kpi-meta">Cần chấm điểm &amp; gửi nhận xét</div>
          </div>
          <span class="kpi-icon amber" aria-hidden="true">⏳</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Đã hoàn tất chấm</div>
            <div class="kpi-value" style="color:var(--color-success);white-space:nowrap;">${gradedList.length} bài</div>
            <div class="kpi-meta">Sinh viên đã nhận được phản hồi</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">✓</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Điểm trung bình đã chấm</div>
            <div class="kpi-value" style="color:var(--color-info);white-space:nowrap;">${avgGraded} / 10</div>
            <div class="kpi-meta">Tính trên ${gradedList.length} bài đã công bố</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">⭐</span>
        </article>
      </section>

      <!-- 2-Column Grading Workspace -->
      <div class="bento-grid" style="grid-template-columns:minmax(0,0.9fr) minmax(0,1.4fr);align-items:start;">
        <!-- LEFT: Submissions Queue -->
        <section class="card" aria-label="Hàng đợi bài nộp">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <h2 class="card-title">Hàng đợi bài nộp</h2>
              <p class="text-caption">Chọn 1 bài để xem chi tiết và chấm điểm</p>
            </div>
          </div>

          <div class="filter-bar" style="flex-direction:column;align-items:stretch;gap:10px;">
            <div class="chip-group" id="gr-status-chips">
              <button type="button" class="chip ${state.filterStatus === "ALL" ? "active" : ""}" data-status="ALL">Tất cả (${total})</button>
              <button type="button" class="chip ${state.filterStatus === "pending" ? "active" : ""}" data-status="pending">Chờ chấm (${pendingList.length})</button>
              <button type="button" class="chip ${state.filterStatus === "graded" ? "active" : ""}" data-status="graded">Đã chấm (${gradedList.length})</button>
            </div>

            <select
              id="gr-asg-filter"
              class="form-select"
              aria-label="Lọc theo bài tập"
              style="min-height:36px;padding:6px 12px;font-size:13px;"
            >
              <option value="ALL">Tất cả bài tập (${state.assignments.length})</option>
              ${state.assignments
                .map(
                  (a) =>
                    `<option value="${a.id}" ${String(state.filterAssignmentId) === String(a.id) ? "selected" : ""}>${escapeHtml(a.title)}</option>`
                )
                .join("")}
            </select>
          </div>

          <div id="grading-queue-list"></div>
        </section>

        <!-- RIGHT: Grading Detail Panel -->
        <section class="card" aria-label="Khung chấm điểm chi tiết">
          <div id="grading-detail-root"></div>
        </section>
      </div>
    `;

    bindTopEvents();
    renderQueue();
    renderDetail();
  }

  function bindTopEvents() {
    document.getElementById("btn-jump-pending")?.addEventListener("click", () => {
      state.filterStatus = "pending";
      const firstPending = state.submissions.find((s) => s.status === "pending");
      if (firstPending) state.selectedSubId = firstPending.id;
      renderPage();
    });

    document.querySelectorAll("#gr-status-chips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filterStatus = chip.getAttribute("data-status") || "ALL";
        document
          .querySelectorAll("#gr-status-chips .chip")
          .forEach((c) => c.classList.toggle("active", c === chip));
        renderQueue();
      });
    });

    document.getElementById("gr-asg-filter")?.addEventListener("change", (e) => {
      state.filterAssignmentId = e.target.value;
      renderQueue();
    });
  }

  function renderQueue() {
    const container = document.getElementById("grading-queue-list");
    if (!container) return;

    const filtered = state.submissions.filter((s) => {
      if (state.filterStatus !== "ALL" && s.status !== state.filterStatus) return false;
      if (state.filterAssignmentId !== "ALL" && String(s.assignmentId) !== String(state.filterAssignmentId)) {
        return false;
      }
      if (state.searchQuery) {
        const stu = getStudent(s.studentId);
        const asg = getAssignment(s.assignmentId);
        const hay = `${stu.name} ${stu.email} ${asg.title} ${asg.type}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      renderEmpty(
        container,
        `Không có bài nộp nào khớp bộ lọc hiện tại.
         <div style="margin-top:12px;">
           <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-gr-filters">Xóa bộ lọc</button>
         </div>`
      );
      document.getElementById("btn-reset-gr-filters")?.addEventListener("click", () => {
        state.filterStatus = "ALL";
        state.filterAssignmentId = "ALL";
        state.searchQuery = "";
        const gSearch = document.getElementById("lf-global-search");
        if (gSearch) gSearch.value = "";
        renderPage();
      });
      return;
    }

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${filtered
          .map((sub) => {
            const stu = getStudent(sub.studentId);
            const asg = getAssignment(sub.assignmentId);
            const isSelected = String(sub.id) === String(state.selectedSubId);
            const isPending = sub.status === "pending";
            return `
              <article
                data-select-sub="${sub.id}"
                style="padding:14px;border-radius:var(--radius-md);cursor:pointer;background:${
                  isSelected ? "var(--color-primary-bg)" : "var(--color-surface-subtle)"
                };border:${
                  isSelected ? "2px solid var(--color-primary)" : "1px solid var(--color-border)"
                };"
              >
                <div class="flex items-center justify-between gap-2 mb-1">
                  <div class="flex items-center gap-2">
                    <span class="avatar-circle" style="width:28px;height:28px;font-size:11px;">${getInitials(stu.name)}</span>
                    <strong style="font-size:14px;color:var(--color-ink);">${escapeHtml(stu.name)}</strong>
                  </div>
                  ${
                    isPending
                      ? `<span class="badge badge-amber" style="white-space:nowrap;">Chờ chấm</span>`
                      : `<span class="badge badge-success" style="white-space:nowrap;">${Number(sub.score).toFixed(1)} / 10</span>`
                  }
                </div>
                <div style="font-size:12.5px;color:var(--color-text-secondary);margin-bottom:4px;">
                  ${escapeHtml(asg.title)}
                </div>
                <div style="font-size:11.5px;color:var(--color-text-muted);">
                  ${asg.type === "speaking" ? "🎙 Speaking" : "✍ Writing"} · ${escapeHtml(asg.level)} · Nộp ${formatDateTime(sub.submittedAt)}
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    container.querySelectorAll("[data-select-sub]").forEach((el) => {
      el.addEventListener("click", () => {
        stopAudioSimulation();
        state.selectedSubId = el.getAttribute("data-select-sub");
        renderQueue();
        renderDetail();
      });
    });
  }

  function renderDetail() {
    const panel = document.getElementById("grading-detail-root");
    if (!panel) return;

    const sub = state.submissions.find((s) => String(s.id) === String(state.selectedSubId));
    if (!sub) {
      renderEmpty(panel, "Hãy chọn một bài nộp trong hàng đợi bên trái để bắt đầu chấm điểm.");
      return;
    }

    const stu = getStudent(sub.studentId);
    const asg = getAssignment(sub.assignmentId);
    const isSpeaking = Boolean(sub.audioUrl) || asg.type === "speaking";
    const wordCount = String(sub.content || "").trim().split(/\s+/).filter(Boolean).length;
    const isGraded = sub.status === "graded";

    panel.innerHTML = `
      <div class="card-header" style="flex-wrap:wrap;">
        <div>
          <div class="flex items-center gap-2 mb-1" style="flex-wrap:wrap;">
            <h2 class="card-title">${escapeHtml(stu.name)}</h2>
            <span class="badge badge-teal">${escapeHtml(asg.level)}</span>
            <span class="badge ${isSpeaking ? "badge-amber" : "badge-info"}">${isSpeaking ? "Speaking" : "Writing"}</span>
            ${
              isGraded
                ? `<span class="badge badge-success">Đã chấm: ${Number(sub.score).toFixed(1)} / 10</span>`
                : `<span class="badge badge-amber">Chờ chấm</span>`
            }
          </div>
          <p class="text-caption">
            Bài tập: <strong>${escapeHtml(asg.title)}</strong> · Nộp lúc ${formatDateTime(sub.submittedAt)}
          </p>
        </div>
      </div>

      <!-- Student Submission Content -->
      <div
        style="padding:16px;border-radius:var(--radius-md);background:var(--color-surface-subtle);border:1px solid var(--color-border);margin-bottom:16px;"
      >
        <div class="flex items-center justify-between gap-2 mb-2">
          <strong style="font-size:12.5px;text-transform:uppercase;color:var(--color-text-muted);">
            ${isSpeaking ? "Bản ghi âm & Mô tả bài Speaking" : `Nội dung bài viết Writing (${wordCount} từ)`}
          </strong>
        </div>

        <p style="font-size:14.5px;line-height:1.7;color:var(--color-ink);margin-bottom:${isSpeaking ? "14px" : "0"};">
          ${escapeHtml(sub.content || "(Sinh viên không nhập mô tả kèm theo)")}
        </p>

        ${
          isSpeaking
            ? `
            <div
              style="padding:12px 14px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);display:flex;align-items:center;gap:12px;flex-wrap:wrap;"
            >
              <button type="button" class="btn btn-primary btn-sm" id="btn-play-audio" style="min-height:36px;">
                ▶ Phát Audio
              </button>
              <div style="flex:1;min-width:160px;">
                <div style="font-size:12.5px;font-weight:700;color:var(--color-ink);margin-bottom:5px;">
                  Bản ghi âm bài nói của ${escapeHtml(stu.name)}
                </div>
                <div style="height:6px;border-radius:999px;background:var(--color-border);overflow:hidden;">
                  <div id="gr-audio-bar" style="height:100%;width:0%;background:var(--color-primary);transition:width 0.2s linear;"></div>
                </div>
              </div>
              <span id="gr-audio-time" style="font-size:12px;font-weight:700;color:var(--color-text-muted);">00:00 / 01:00</span>
            </div>`
            : ""
        }
      </div>

      <!-- Quick Rubric Chips -->
      <div style="margin-bottom:16px;">
        <div style="font-size:12.5px;font-weight:700;color:var(--color-text-muted);margin-bottom:8px;text-transform:uppercase;">
          Chọn nhanh tiêu chí Rubric (tự điền vào nhận xét)
        </div>
        <div class="chip-group" id="gr-rubric-chips">
          ${RUBRIC_CRITERIA.map(
            (r, idx) =>
              `<button type="button" class="chip" data-rubric-idx="${idx}" style="font-size:12px;min-height:32px;">+ ${escapeHtml(r.label)}</button>`
          ).join("")}
        </div>
      </div>

      <!-- Grading Form -->
      <form id="form-grade-submission" novalidate>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="gr-score">
              Điểm số (thang 0 – 10) <span style="color:var(--color-danger);">*</span>
            </label>
            <input
              class="form-control"
              id="gr-score"
              type="number"
              min="0"
              max="10"
              step="0.5"
              value="${sub.score !== null && sub.score !== undefined ? sub.score : ""}"
              placeholder="VD: 8.5"
              required
            />
            <div class="form-error hidden" id="err-gr-score"></div>
          </div>

          <div class="form-group">
            <label class="form-label">Trạng thái sau khi lưu</label>
            <div style="padding:10px 14px;border-radius:var(--radius-md);background:var(--color-success-soft);color:var(--color-success);font-size:13px;font-weight:700;">
              ✓ Đã chấm — Hiển thị ngay cho Sinh viên
            </div>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="gr-feedback">
            Nhận xét gửi Sinh viên <span style="color:var(--color-danger);">*</span>
          </label>
          <textarea
            class="form-textarea"
            id="gr-feedback"
            rows="4"
            placeholder="Nhập nhận xét chi tiết về điểm mạnh và điểm cần cải thiện..."
            required
          >${escapeHtml(sub.feedback || "")}</textarea>
          <div class="form-error hidden" id="err-gr-feedback"></div>
        </div>

        <div class="flex gap-2" style="justify-content:flex-end;">
          <button type="submit" class="btn btn-primary" id="btn-save-grade">
            ${isGraded ? "Cập nhật điểm & Phản hồi" : "Lưu điểm & Gửi phản hồi"}
          </button>
        </div>
      </form>
    `;

    // Audio player simulation
    const playBtn = document.getElementById("btn-play-audio");
    if (playBtn) {
      playBtn.addEventListener("click", () => {
        if (state.isPlayingAudio) {
          stopAudioSimulation();
          playBtn.textContent = "▶ Phát Audio";
          return;
        }
        state.isPlayingAudio = true;
        state.audioProgress = 0;
        const displayRate = getDefaultAudioSpeed();
        const engineRate =
          displayRate <= 0.8
            ? Math.max(0.45, Number((displayRate * 0.65).toFixed(2)))
            : displayRate >= 1.2
              ? Number((displayRate * 1.12).toFixed(2))
              : displayRate;
        const rateLabel = Number.isInteger(displayRate) ? displayRate.toFixed(1) : String(displayRate);
        playBtn.textContent = "⏸ Tạm dừng";
        showToast(`Đang phát Audio bài nộp (${rateLabel}x)...`, "success");

        if ("speechSynthesis" in window && sub.content) {
          if (speakTimer) {
            clearTimeout(speakTimer);
            speakTimer = null;
          }
          window.speechSynthesis.cancel();
          const voice = pickEnglishVoice();
          const u = new SpeechSynthesisUtterance(sub.content);
          u.lang = voice?.lang || "en-US";
          if (voice) u.voice = voice;
          u.rate = engineRate;
          u.onend = () => {
            if (activeUtterance === u) {
              stopAudioSimulation();
              const bar = document.getElementById("gr-audio-bar");
              const timeEl = document.getElementById("gr-audio-time");
              if (bar) bar.style.width = "100%";
              if (timeEl) timeEl.textContent = "01:00 / 01:00";
              if (playBtn) playBtn.textContent = "▶ Phát lại";
            }
          };
          u.onerror = () => {
            if (activeUtterance === u) {
              stopAudioSimulation();
              if (playBtn) playBtn.textContent = "▶ Phát Audio";
            }
          };
          activeUtterance = u;
          speakTimer = setTimeout(() => {
            speakTimer = null;
            if (state.isPlayingAudio && activeUtterance === u) {
              window.speechSynthesis.speak(u);
            }
          }, 40);
        }

        state.audioTimer = setInterval(() => {
          state.audioProgress += 5 * displayRate;
          const bar = document.getElementById("gr-audio-bar");
          const timeEl = document.getElementById("gr-audio-time");
          if (bar) bar.style.width = `${Math.min(100, state.audioProgress)}%`;
          if (timeEl) {
            const sec = Math.min(60, Math.round((state.audioProgress / 100) * 60));
            timeEl.textContent = `00:${String(sec).padStart(2, "0")} / 01:00`;
          }
          if (state.audioProgress >= 100) {
            stopAudioSimulation();
            if (playBtn) playBtn.textContent = "▶ Phát lại";
          }
        }, 300);
      });
    }

    // Rubric quick-insert chips
    panel.querySelectorAll("[data-rubric-idx]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const idx = Number(chip.getAttribute("data-rubric-idx"));
        const rubric = RUBRIC_CRITERIA[idx];
        const fbEl = document.getElementById("gr-feedback");
        if (!rubric || !fbEl) return;
        const current = fbEl.value.trim();
        if (!current.includes(rubric.note)) {
          fbEl.value = current ? `${current} ${rubric.note}` : rubric.note;
        }
        chip.classList.add("active");
        fbEl.classList.remove("is-invalid");
        document.getElementById("err-gr-feedback")?.classList.add("hidden");
      });
    });

    // Save Grade Submit
    document.getElementById("form-grade-submission")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const scoreInput = document.getElementById("gr-score");
      const fbInput = document.getElementById("gr-feedback");
      const errScore = document.getElementById("err-gr-score");
      const errFb = document.getElementById("err-gr-feedback");

      scoreInput.classList.remove("is-invalid");
      fbInput.classList.remove("is-invalid");
      errScore.classList.add("hidden");
      errFb.classList.add("hidden");

      const scoreVal = Number(scoreInput.value);
      const feedback = fbInput.value.trim();

      let valid = true;
      if (scoreInput.value.trim() === "" || Number.isNaN(scoreVal) || scoreVal < 0 || scoreVal > 10) {
        scoreInput.classList.add("is-invalid");
        errScore.textContent = "Điểm số phải là số hợp lệ từ 0 đến 10.";
        errScore.classList.remove("hidden");
        valid = false;
      }
      if (!feedback || feedback.length < 5) {
        fbInput.classList.add("is-invalid");
        errFb.textContent = "Vui lòng nhập nhận xét tối thiểu 5 ký tự (hoặc chọn nhanh tiêu chí Rubric).";
        errFb.classList.remove("hidden");
        valid = false;
      }
      if (!valid) return;

      const btn = document.getElementById("btn-save-grade");
      btn.disabled = true;
      btn.textContent = "Đang lưu điểm...";

      try {
        const updated = await api.update("submissions", sub.id, {
          score: scoreVal,
          feedback,
          status: "graded",
          gradedAt: new Date().toISOString(),
        });
        const idx = state.submissions.findIndex((s) => String(s.id) === String(sub.id));
        if (idx !== -1 && updated) state.submissions[idx] = updated;
        showToast(`Đã lưu điểm ${scoreVal}/10 và gửi phản hồi cho ${stu.name}!`, "success");
        renderPage();
      } catch {
        showToast("Không thể lưu kết quả chấm bài. Vui lòng thử lại.", "error");
      } finally {
        btn.disabled = false;
      }
    });
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  loadData();
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
