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
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["student", "admin"]);

if (sessionUser) {
  const TYPE_META = {
    writing: { label: "Bài Viết (Writing)", badge: "badge-teal" },
    speaking: { label: "Bài Nói (Speaking)", badge: "badge-amber" },
    vocab: { label: "Từ vựng (Vocab)", badge: "badge-info" },
  };

  const state = {
    assignments: [],
    mySubmissions: [],
    topicsMap: new Map(),
    teachersMap: new Map(),
    filterStatus: "ALL", // ALL | not_submitted | pending | graded | closed
    searchQuery: "",
    selectedAssignmentId: null,
  };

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
    state.selectedAssignmentId = id;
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

    // Case 2: Pending
    if (item.derivedStatus === "pending" && sub) {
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
                </div>`
              : ""
          }
          <p class="text-body">${escapeHtml(sub.content)}</p>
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

    // Case 4: Open assignment overview
    return `
      ${headerHtml}
      <div class="ss-submitted-box">
        <div class="text-caption" style="font-weight:800;text-transform:uppercase;margin-bottom:6px;">
          Trạng thái nộp bài
        </div>
        <p class="text-body">
          Bài tập đang mở nhận bài tới ngày <strong>${formatDateVi(item.dueDate)}</strong>. Hãy chuẩn bị nội dung ${
            item.type === "speaking" ? "bài nói & tệp ghi âm .mp3" : "bài viết Tiếng Anh"
          } của bạn.
        </p>
      </div>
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

  loadSubmissions();
}
