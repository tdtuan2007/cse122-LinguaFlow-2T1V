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
    assignments: [],
    submissions: [],
    topics: [],
    activeStudentCount: 0,
    searchQuery: "",
  };

  renderAppShell({
    role: "teacher",
    activePage: "teacher-assignment",
    pageTitle: "Giao bài tập & Hạn nộp",
    pageSubtitle: "Giao bài Nói / Viết / Từ vựng mới và theo dõi tỷ lệ hoàn thành của lớp",
    searchPlaceholder: "Tìm bài tập theo tiêu đề, chủ đề...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      renderAssignmentsTable();
    },
  });

  const root = document.getElementById("teacher-assignment-root");

  async function loadData() {
    renderLoading(root);
    try {
      const [assignments, submissions, topics, users] = await Promise.all([
        api.getAll("assignments"),
        api.getAll("submissions"),
        api.getAll("topics"),
        api.getAll("users"),
      ]);

      state.assignments = assignments;
      state.submissions = submissions;
      state.topics = topics;
      state.activeStudentCount = Math.max(
        1,
        users.filter((u) => u.role === "student" && u.status !== "disabled").length
      );

      renderPage();
    } catch {
      renderError(root, loadData);
    }
  }

  function getTopicName(topicId) {
    const t = state.topics.find((item) => String(item.id) === String(topicId));
    return t ? t.name : `Chủ đề #${topicId}`;
  }

  function getComputedStatus(asg) {
    if (asg.status === "archived") return "archived";
    if (asg.status === "closed") return "closed";
    if (asg.dueDate && new Date(asg.dueDate).getTime() < Date.now()) return "overdue";
    return "open";
  }

  function getSubmittedStudentCount(assignmentId) {
    const uniqueStudents = new Set(
      state.submissions
        .filter((s) => String(s.assignmentId) === String(assignmentId))
        .map((s) => String(s.studentId))
    );
    return uniqueStudents.size;
  }

  function renderPage() {
    const activeAssignments = state.assignments.filter((a) => a.status !== "archived");
    const openCount = activeAssignments.filter((a) => getComputedStatus(a) === "open").length;
    const closedOrOverdueCount = activeAssignments.length - openCount;

    const totalRateSum = activeAssignments.reduce((sum, a) => {
      const submitted = getSubmittedStudentCount(a.id);
      return sum + Math.min(100, Math.round((submitted / state.activeStudentCount) * 100));
    }, 0);
    const avgRate = activeAssignments.length > 0 ? Math.round(totalRateSum / activeAssignments.length) : 0;

    root.innerHTML = `
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <h1 class="text-h2" style="color:#ffffff;">
            Giao bài tập &amp; Theo dõi tỷ lệ nộp của lớp
          </h1>
          <p>
            Giao bài luyện Nói (Speaking), Viết (Writing) hoặc Từ vựng, thiết lập hạn nộp và chuyển nhanh sang chấm điểm.
          </p>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <a href="teacher-grading.html" class="btn btn-accent">
            Mở hàng đợi Chấm bài →
          </a>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Thống kê bài tập đã giao">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tổng bài đã giao</div>
            <div class="kpi-value" style="color:var(--color-primary);">${activeAssignments.length} bài</div>
            <div class="kpi-meta">${state.assignments.length - activeAssignments.length} bài đã lưu trữ</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">📋</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Đang mở nộp</div>
            <div class="kpi-value" style="color:var(--color-success);">${openCount} bài</div>
            <div class="kpi-meta">Sinh viên đang có thể nộp bài</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">✓</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Quá hạn / Đã đóng</div>
            <div class="kpi-value" style="color:var(--color-accent-hover);">${closedOrOverdueCount} bài</div>
            <div class="kpi-meta">Đã qua hạn nộp hoặc đóng thủ công</div>
          </div>
          <span class="kpi-icon amber" aria-hidden="true">⏰</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tỷ lệ nộp trung bình</div>
            <div class="kpi-value" style="color:var(--color-info);">${avgRate}%</div>
            <div class="kpi-meta">Tính trên ${state.activeStudentCount} SV đang hoạt động</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">📊</span>
        </article>
      </section>

      <!-- Tracking Table -->
      <section class="card">
        <div class="card-header" style="flex-wrap:wrap;">
          <div>
            <h2 class="card-title">Bảng theo dõi bài tập đã giao</h2>
            <p class="text-caption">Theo dõi số SV đã nộp / tổng SV lớp và chuyển nhanh sang chấm điểm</p>
          </div>
        </div>
        <div id="assignments-table-container"></div>
      </section>
    `;

    renderAssignmentsTable();
  }

  function renderAssignmentsTable() {
    const container = document.getElementById("assignments-table-container");
    if (!container) return;

    const filtered = state.assignments.filter((a) => {
      if (getComputedStatus(a) === "archived") return false;
      if (state.searchQuery) {
        const hay = `${a.title} ${getTopicName(a.topicId)} ${a.type} ${a.level}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      renderEmpty(container, "Không tìm thấy bài tập nào phù hợp.");
      return;
    }

    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Bài tập &amp; Chủ đề</th>
              <th>Kỹ năng</th>
              <th>Hạn nộp</th>
              <th>Tỷ lệ nộp</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map((a) => {
                const st = getComputedStatus(a);
                const submitted = getSubmittedStudentCount(a.id);
                const pct = Math.min(100, Math.round((submitted / state.activeStudentCount) * 100));
                const typeBadge =
                  a.type === "speaking"
                    ? `<span class="badge badge-amber">Speaking</span>`
                    : a.type === "writing"
                    ? `<span class="badge badge-info">Writing</span>`
                    : `<span class="badge badge-teal">Vocab</span>`;

                const statusBadge =
                  st === "open"
                    ? `<span class="badge badge-success">Đang mở</span>`
                    : st === "overdue"
                    ? `<span class="badge badge-danger">Quá hạn</span>`
                    : `<span class="badge badge-neutral">Đã đóng</span>`;

                return `
                  <tr>
                    <td>
                      <div style="font-weight:700;color:var(--color-ink);margin-bottom:2px;">${escapeHtml(a.title)}</div>
                      <div style="font-size:12px;color:var(--color-text-muted);">
                        ${escapeHtml(getTopicName(a.topicId))} · Cấp độ ${escapeHtml(a.level)}
                      </div>
                    </td>
                    <td>${typeBadge}</td>
                    <td style="white-space:nowrap;font-size:13px;">${formatDueDate(a.dueDate)}</td>
                    <td style="min-width:120px;">
                      <div style="font-size:12.5px;font-weight:700;color:var(--color-primary);margin-bottom:4px;">
                        ${submitted} / ${state.activeStudentCount} SV (${pct}%)
                      </div>
                      <div style="height:6px;border-radius:999px;background:var(--color-border);overflow:hidden;">
                        <div style="height:100%;width:${pct}%;background:var(--color-primary);border-radius:999px;"></div>
                      </div>
                    </td>
                    <td>${statusBadge}</td>
                    <td>
                      <a href="teacher-grading.html?assignmentId=${encodeURIComponent(a.id)}" class="btn btn-secondary btn-sm" style="min-height:30px;padding:0 10px;font-size:12px;">
                        Chấm (${submitted})
                      </a>
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function formatDueDate(iso) {
    if (!iso) return "—";
    try {
      const d = new Date(iso);
      return d.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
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
