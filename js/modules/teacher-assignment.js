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
  const state = {
    assignments: [],
    submissions: [],
    topics: [],
    activeStudentCount: 0,
    filterType: "ALL",
    filterStatus: "ALL",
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

    const activeTopics = state.topics.filter((t) => t.status !== "archived");
    const defaultDue = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 16);

    root.innerHTML = `
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <h1 class="text-h2" style="color:#ffffff;">
            Giao bài tập &amp; Theo dõi tỷ lệ nộp của lớp
          </h1>
          <p>
            Giao bài luyện Nói (Speaking), Viết (Writing) hoặc Từ vựng, thiết lập hạn nộp và theo dõi tiến độ hoàn thành của lớp.
          </p>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Thống kê bài tập đã giao">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tổng bài đã giao</div>
            <div class="kpi-value" style="color:var(--color-primary);white-space:nowrap;">${activeAssignments.length} bài</div>
            <div class="kpi-meta">${state.assignments.length - activeAssignments.length} bài đã lưu trữ</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">📋</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Đang mở nộp</div>
            <div class="kpi-value" style="color:var(--color-success);white-space:nowrap;">${openCount} bài</div>
            <div class="kpi-meta">Sinh viên đang có thể nộp bài</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">✓</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Quá hạn / Đã đóng</div>
            <div class="kpi-value" style="color:var(--color-accent-hover);white-space:nowrap;">${closedOrOverdueCount} bài</div>
            <div class="kpi-meta">Đã qua hạn nộp hoặc đóng thủ công</div>
          </div>
          <span class="kpi-icon amber" aria-hidden="true">⏰</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tỷ lệ nộp trung bình</div>
            <div class="kpi-value" style="color:var(--color-info);white-space:nowrap;">${avgRate}%</div>
            <div class="kpi-meta">Tính trên ${state.activeStudentCount} SV đang hoạt động</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">📊</span>
        </article>
      </section>

      <!-- Full-Width Stacked Layout: Tracking Table + Create Assignment Form (zero cut-off columns) -->
      <div style="display:flex;flex-direction:column;gap:18px;">
        <!-- Tracking Table -->
        <section class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <h2 class="card-title">Bảng theo dõi bài tập đã giao</h2>
              <p class="text-caption">Theo dõi số SV đã nộp / tổng SV lớp và quản lý trạng thái bài giao</p>
            </div>
            <select
              id="asg-status-filter"
              class="form-select"
              aria-label="Lọc theo trạng thái bài giao"
              style="min-height:36px;padding:6px 12px;width:auto;font-size:13px;"
            >
              <option value="ALL" ${state.filterStatus === "ALL" ? "selected" : ""}>Tất cả trạng thái</option>
              <option value="open" ${state.filterStatus === "open" ? "selected" : ""}>Đang mở</option>
              <option value="overdue" ${state.filterStatus === "overdue" ? "selected" : ""}>Quá hạn</option>
              <option value="closed" ${state.filterStatus === "closed" ? "selected" : ""}>Đã đóng</option>
              <option value="archived" ${state.filterStatus === "archived" ? "selected" : ""}>Đã lưu trữ</option>
            </select>
          </div>

          <div class="filter-bar">
            <div class="chip-group" id="asg-type-chips">
              ${[
                ["ALL", "Tất cả kỹ năng"],
                ["writing", "Writing"],
                ["speaking", "Speaking"],
                ["vocab", "Vocab"],
              ]
                .map(
                  ([val, lbl]) =>
                    `<button type="button" class="chip ${state.filterType === val ? "active" : ""}" data-type="${val}">${lbl}</button>`
                )
                .join("")}
            </div>
          </div>

          <div id="assignments-table-container"></div>
        </section>

        <!-- Create Assignment Form -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Giao bài tập mới</h2>
              <p class="text-caption">Bài giao sẽ hiển thị ngay trên trang Sinh viên</p>
            </div>
            <span class="badge badge-teal" style="white-space:nowrap;">Tạo mới</span>
          </div>

          <form id="form-create-assignment" novalidate>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="asg-title">
                  Tiêu đề bài tập <span style="color:var(--color-danger);">*</span>
                </label>
                <input
                  class="form-control"
                  id="asg-title"
                  type="text"
                  placeholder="VD: Ghi âm 1 phút nói về kế hoạch cuối tuần"
                  required
                />
                <div class="form-error hidden" id="err-asg-title"></div>
              </div>

              <div class="form-group">
                <label class="form-label" for="asg-topic">Chủ đề</label>
                <select class="form-select" id="asg-topic">
                  ${activeTopics
                    .map((t) => `<option value="${t.id}">${escapeHtml(t.name)} (${escapeHtml(t.level)})</option>`)
                    .join("")}
                </select>
              </div>
            </div>

            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="asg-type">Kỹ năng *</label>
                <select class="form-select" id="asg-type">
                  <option value="writing">Writing (Bài viết)</option>
                  <option value="speaking">Speaking (Ghi âm nói)</option>
                  <option value="vocab">Vocab (Ôn tập từ vựng)</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="asg-level">Cấp độ CEFR</label>
                <select class="form-select" id="asg-level">
                  <option value="A2">A2</option>
                  <option value="B1" selected>B1</option>
                  <option value="B2">B2</option>
                  <option value="C1">C1</option>
                </select>
              </div>

              <div class="form-group">
                <label class="form-label" for="asg-due">
                  Hạn nộp bài <span style="color:var(--color-danger);">*</span>
                </label>
                <input class="form-control" id="asg-due" type="datetime-local" value="${defaultDue}" required />
                <div class="form-error hidden" id="err-asg-due"></div>
              </div>
            </div>

            <div class="flex" style="justify-content:flex-end;">
              <button type="submit" class="btn btn-primary" id="btn-submit-assignment">
                + Giao bài cho cả lớp
              </button>
            </div>
          </form>
        </section>
      </div>
    `;

    bindEvents();
    renderAssignmentsTable();
  }

  function bindEvents() {
    document.querySelectorAll("#asg-type-chips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filterType = chip.getAttribute("data-type") || "ALL";
        document
          .querySelectorAll("#asg-type-chips .chip")
          .forEach((c) => c.classList.toggle("active", c === chip));
        renderAssignmentsTable();
      });
    });

    document.getElementById("asg-status-filter")?.addEventListener("change", (e) => {
      state.filterStatus = e.target.value;
      renderAssignmentsTable();
    });

    document.getElementById("form-create-assignment")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearFormErrors(e.currentTarget);

      const title = document.getElementById("asg-title").value.trim();
      const type = document.getElementById("asg-type").value;
      const level = document.getElementById("asg-level").value;
      const topicId = Number(document.getElementById("asg-topic").value);
      const dueRaw = document.getElementById("asg-due").value;

      let valid = true;
      if (!title || title.length < 5) {
        setFieldError("asg-title", "err-asg-title", "Tiêu đề bài tập cần tối thiểu 5 ký tự.");
        valid = false;
      }
      if (!dueRaw) {
        setFieldError("asg-due", "err-asg-due", "Vui lòng chọn hạn nộp bài.");
        valid = false;
      }
      if (!valid) return;

      const btn = document.getElementById("btn-submit-assignment");
      btn.disabled = true;
      btn.textContent = "Đang giao bài...";

      try {
        const created = await api.create("assignments", {
          title,
          type,
          teacherId: sessionUser.id,
          topicId,
          level,
          dueDate: new Date(dueRaw).toISOString(),
          status: "open",
        });
        state.assignments.unshift(created);
        showToast("Đã giao bài tập mới thành công!", "success");
        renderPage();
      } catch {
        showToast("Không thể giao bài tập. Vui lòng thử lại.", "error");
      } finally {
        btn.disabled = false;
      }
    });
  }

  function renderAssignmentsTable() {
    const container = document.getElementById("assignments-table-container");
    if (!container) return;

    const filtered = state.assignments.filter((a) => {
      const st = getComputedStatus(a);
      if (state.filterStatus === "ALL" && st === "archived") return false;
      if (state.filterStatus !== "ALL" && st !== state.filterStatus) return false;
      if (state.filterType !== "ALL" && a.type !== state.filterType) return false;
      if (state.searchQuery) {
        const hay = `${a.title} ${getTopicName(a.topicId)} ${a.type} ${a.level}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      renderEmpty(
        container,
        `Không tìm thấy bài tập nào khớp bộ lọc hiện tại.
         <div style="margin-top:12px;">
           <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-asg-filters">Xóa bộ lọc</button>
         </div>`
      );
      document.getElementById("btn-reset-asg-filters")?.addEventListener("click", () => {
        state.filterType = "ALL";
        state.filterStatus = "ALL";
        state.searchQuery = "";
        const gSearch = document.getElementById("lf-global-search");
        if (gSearch) gSearch.value = "";
        renderPage();
      });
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
                    : st === "closed"
                    ? `<span class="badge badge-neutral">Đã đóng</span>`
                    : `<span class="badge badge-danger">Lưu trữ</span>`;

                return `
                  <tr style="${st === "archived" ? "opacity:0.65;" : ""}">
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
                      <div class="flex gap-2" style="flex-wrap:wrap;">
                        <a href="teacher-grading.html?assignmentId=${encodeURIComponent(a.id)}" class="btn btn-secondary btn-sm" style="min-height:30px;padding:0 10px;font-size:12px;">
                          Chấm (${submitted})
                        </a>
                        ${
                          st === "archived"
                            ? `<button type="button" class="btn btn-primary btn-sm" data-reopen-asg="${a.id}" style="min-height:30px;padding:0 10px;font-size:12px;">Khôi phục</button>`
                            : `${
                                st === "closed"
                                  ? `<button type="button" class="btn btn-primary btn-sm" data-reopen-asg="${a.id}" style="min-height:30px;padding:0 10px;font-size:12px;">Mở lại</button>`
                                  : `<button type="button" class="btn btn-secondary btn-sm" data-close-asg="${a.id}" style="min-height:30px;padding:0 10px;font-size:12px;">Đóng bài</button>`
                              }
                              <button type="button" class="btn btn-danger-soft btn-sm" data-archive-asg="${a.id}" style="min-height:30px;padding:0 10px;font-size:12px;">Lưu trữ</button>`
                        }
                      </div>
                    </td>
                  </tr>
                `;
              })
              .join("")}
          </tbody>
        </table>
      </div>
    `;

    container.querySelectorAll("[data-close-asg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-close-asg");
        try {
          const updated = await api.update("assignments", id, { status: "closed" });
          const idx = state.assignments.findIndex((a) => String(a.id) === String(id));
          if (idx !== -1 && updated) state.assignments[idx] = updated;
          showToast("Đã đóng bài tập (SV vẫn xem lại được nhưng không nộp mới).", "success");
          renderPage();
        } catch {
          showToast("Không thể đóng bài tập.", "error");
        }
      });
    });

    container.querySelectorAll("[data-archive-asg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-archive-asg");
        try {
          const updated = await api.archive("assignments", id);
          const idx = state.assignments.findIndex((a) => String(a.id) === String(id));
          if (idx !== -1 && updated) state.assignments[idx] = updated;
          showToast("Đã lưu trữ bài tập (Archive).", "success");
          renderPage();
        } catch {
          showToast("Không thể lưu trữ bài tập.", "error");
        }
      });
    });

    container.querySelectorAll("[data-reopen-asg]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-reopen-asg");
        try {
          const updated = await api.update("assignments", id, { status: "open" });
          const idx = state.assignments.findIndex((a) => String(a.id) === String(id));
          if (idx !== -1 && updated) state.assignments[idx] = updated;
          showToast("Đã mở lại bài tập.", "success");
          renderPage();
        } catch {
          showToast("Không thể khôi phục bài tập.", "error");
        }
      });
    });
  }

  function formatDueDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  function setFieldError(inputId, errId, msg) {
    document.getElementById(inputId)?.classList.add("is-invalid");
    const el = document.getElementById(errId);
    if (el) {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function clearFormErrors(formEl) {
    formEl?.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
    formEl?.querySelectorAll(".form-error").forEach((el) => {
      el.textContent = "";
      el.classList.add("hidden");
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
