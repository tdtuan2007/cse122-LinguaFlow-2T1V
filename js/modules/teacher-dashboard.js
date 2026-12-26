import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
} from "../main.js";
import { renderAppShell, getInitials } from "./layout.js";

const sessionUser = requireRole(["teacher", "admin"]);

if (sessionUser) {
  const state = {
    students: [],
    pendingSubmissions: [],
    gradedSubmissions: [],
    assignments: [],
    quizResults: [],
    materialCounts: { vocabSets: 0, listeningLessons: 0, quizzes: 0 },
    filterLevel: "ALL",
    filterStatus: "ALL",
    onlyAttention: false,
    searchQuery: "",
    sortBy: "learned_desc",
  };

  renderAppShell({
    role: "teacher",
    activePage: "teacher-dashboard",
    pageTitle: "Tổng quan lớp học",
    pageSubtitle: "Theo dõi tiến độ sinh viên, điểm trung bình & bài nộp chờ chấm",
    searchPlaceholder: "Tìm sinh viên theo tên, email...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      const inlineSearch = document.getElementById("td-inline-search");
      if (inlineSearch && inlineSearch.value !== val) {
        inlineSearch.value = val;
      }
      renderStudentTable();
    },
  });

  const root = document.getElementById("teacher-dashboard-root");

  async function loadDashboard() {
    renderLoading(root);
    try {
      const [
        users,
        vocabSets,
        listeningLessons,
        quizzes,
        quizResults,
        assignments,
        submissions,
      ] = await Promise.all([
        api.getAll("users"),
        api.getAll("vocabSets"),
        api.getAll("listeningLessons"),
        api.getAll("quizzes"),
        api.getAll("quizResults"),
        api.getAll("assignments"),
        api.getAll("submissions"),
      ]);

      const quizByStudent = new Map();
      for (const qr of quizResults) {
        const list = quizByStudent.get(qr.studentId) || [];
        list.push(Number(qr.score) || 0);
        quizByStudent.set(qr.studentId, list);
      }

      const subByStudent = new Map();
      for (const sb of submissions) {
        if (sb.status === "graded" && sb.score !== null && sb.score !== undefined) {
          const list = subByStudent.get(sb.studentId) || [];
          list.push(Number(sb.score));
          subByStudent.set(sb.studentId, list);
        }
      }

      const rawStudents = users.filter((u) => u.role === "student");
      state.students = rawStudents.map((stu) => {
        const qScores = quizByStudent.get(stu.id) || [];
        const sScores = subByStudent.get(stu.id) || [];
        const allScores = [...qScores, ...sScores];
        const avgScore =
          allScores.length > 0
            ? allScores.reduce((sum, n) => sum + n, 0) / allScores.length
            : null;
        const latestQuizScore = qScores.length > 0 ? qScores[qScores.length - 1] : null;
        return {
          ...stu,
          avgScore,
          latestQuizScore,
          quizCount: qScores.length,
        };
      });

      const userMap = new Map(users.map((u) => [u.id, u]));
      const asgMap = new Map(assignments.map((a) => [a.id, a]));

      state.pendingSubmissions = submissions
        .filter((s) => s.status === "pending")
        .map((s) => ({
          ...s,
          studentName: userMap.get(s.studentId)?.name || `SV #${s.studentId}`,
          assignmentTitle: asgMap.get(s.assignmentId)?.title || `Bài tập #${s.assignmentId}`,
          assignmentType: asgMap.get(s.assignmentId)?.type || "writing",
          assignmentLevel: asgMap.get(s.assignmentId)?.level || "B1",
        }));

      state.gradedSubmissions = submissions.filter((s) => s.status === "graded");
      state.assignments = assignments;
      state.quizResults = quizResults;
      state.materialCounts = {
        vocabSets: vocabSets.length,
        listeningLessons: listeningLessons.length,
        quizzes: quizzes.length,
      };

      renderDashboard();
    } catch {
      renderError(root, loadDashboard);
    }
  }

  function renderDashboard() {
    const totalStudents = state.students.length;
    const activeStudents = state.students.filter((s) => s.status !== "disabled").length;
    const disabledStudents = totalStudents - activeStudents;

    const pendingCount = state.pendingSubmissions.length;
    const pendingSpeaking = state.pendingSubmissions.filter(
      (s) => s.assignmentType === "speaking"
    ).length;
    const pendingWriting = state.pendingSubmissions.filter(
      (s) => s.assignmentType === "writing"
    ).length;

    const allClassScores = [
      ...state.quizResults.map((q) => Number(q.score) || 0),
      ...state.gradedSubmissions
        .filter((s) => s.score !== null && s.score !== undefined)
        .map((s) => Number(s.score)),
    ];
    const classAvg =
      allClassScores.length > 0
        ? (allClassScores.reduce((a, b) => a + b, 0) / allClassScores.length).toFixed(1)
        : "0.0";

    const totalMaterials =
      state.materialCounts.vocabSets +
      state.materialCounts.listeningLessons +
      state.materialCounts.quizzes;

    const countByLevel = (lv) => state.students.filter((s) => s.level === lv).length;
    const attentionList = state.students.filter(
      (s) =>
        s.status === "disabled" ||
        (s.streak ?? 0) === 0 ||
        (s.latestQuizScore !== null && s.latestQuizScore <= 7.5)
    );

    root.innerHTML = `
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <h1 class="text-h2" style="color:#ffffff;">
            Tổng quan lớp học · GV ${escapeHtml(sessionUser.name)}
          </h1>
          <p>
            Theo dõi ${totalStudents} sinh viên, điểm trung bình lớp ${classAvg}/10, lọc theo cấp độ CEFR và chấm ${pendingCount} bài đang chờ.
          </p>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <a href="teacher-grading.html" class="btn btn-accent">
            Chấm ${pendingCount} bài chờ →
          </a>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Chỉ số tổng quan lớp học">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tổng sinh viên</div>
            <div class="kpi-value" style="color:var(--color-primary);">${totalStudents} SV</div>
            <div class="kpi-meta">${activeStudents} hoạt động · ${disabledStudents} tạm khóa</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
        </article>

        <article class="kpi-card" style="border-color:var(--color-accent);background:var(--color-accent-soft);">
          <div>
            <div class="kpi-label" style="color:var(--color-accent-hover);">Bài nộp chờ chấm</div>
            <div class="kpi-value" style="color:var(--color-accent-hover);">${pendingCount} bài</div>
            <div class="kpi-meta">${pendingSpeaking} Speaking · ${pendingWriting} Writing</div>
          </div>
          <span class="kpi-icon amber" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m9 12 2 2 4-4"/></svg>
          </span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Điểm trung bình lớp</div>
            <div class="kpi-value" style="color:var(--color-success);">${classAvg} / 10</div>
            <div class="kpi-meta">${state.quizResults.length} lượt Quiz · ${state.gradedSubmissions.length} bài đã chấm</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Học liệu đã xuất bản</div>
            <div class="kpi-value" style="color:var(--color-info);">${totalMaterials} bộ</div>
            <div class="kpi-meta">${state.materialCounts.vocabSets} từ vựng · ${state.materialCounts.listeningLessons} nghe · ${state.materialCounts.quizzes} Quiz</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>
          </span>
        </article>
      </section>

      <!-- Main Bento Grid: Left Student Table + Right Pending Queue & Support Insights -->
      <div class="bento-grid-main">
        <!-- Left: Student List & Filters -->
        <section class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <h2 class="card-title">Danh sách Sinh viên &amp; Bộ lọc trình độ</h2>
              <p class="text-caption">Tìm kiếm, lọc theo cấp độ CEFR, trạng thái tài khoản và theo dõi Streak học tập</p>
            </div>
            <button
              type="button"
              class="chip"
              id="btn-filter-attention"
              style="border-color:var(--color-danger);color:var(--color-danger);"
            >
              Cần chú ý (${attentionList.length})
            </button>
          </div>

          <div class="filter-bar">
            <div class="chip-group" id="level-chip-group" role="group" aria-label="Lọc theo cấp độ CEFR">
              <button type="button" class="chip active" data-level="ALL">Tất cả (${totalStudents})</button>
              <button type="button" class="chip" data-level="A2">A2 (${countByLevel("A2")})</button>
              <button type="button" class="chip" data-level="B1">B1 (${countByLevel("B1")})</button>
              <button type="button" class="chip" data-level="B2">B2 (${countByLevel("B2")})</button>
            </div>

            <div class="flex gap-2" style="flex-wrap:wrap;align-items:center;">
              <input
                type="search"
                id="td-inline-search"
                class="form-control"
                placeholder="Lọc tên hoặc email..."
                aria-label="Lọc tên hoặc email sinh viên"
                style="min-height:36px;padding:6px 12px;width:190px;font-size:13px;"
              />
              <select
                id="td-status-select"
                class="form-select"
                aria-label="Lọc theo trạng thái tài khoản"
                style="min-height:36px;padding:6px 12px;width:auto;font-size:13px;"
              >
                <option value="ALL">Tất cả trạng thái (${totalStudents})</option>
                <option value="active">Hoạt động (${activeStudents})</option>
                <option value="disabled">Tạm khóa (${disabledStudents})</option>
              </select>
              <select
                id="td-sort-select"
                class="form-select"
                aria-label="Sắp xếp danh sách sinh viên"
                style="min-height:36px;padding:6px 12px;width:auto;font-size:13px;"
              >
                <option value="learned_desc">Từ đã học ↓</option>
                <option value="streak_desc">Streak cao nhất ↓</option>
                <option value="score_desc">Điểm TB cao nhất ↓</option>
                <option value="name_asc">Tên A → Z</option>
              </select>
            </div>
          </div>

          <div id="student-table-container"></div>
        </section>

        <!-- Right Column: Pending Submissions + P3 Support Insights -->
        <div style="display:flex;flex-direction:column;gap:18px;min-width:0;">
          <section class="card">
            <div class="card-header">
              <div>
                <h2 class="card-title">Bài nộp chờ chấm</h2>
                <p class="text-caption">Cập nhật theo tiến độ học tập của lớp</p>
              </div>
              <span class="badge badge-amber">${pendingCount} chờ</span>
            </div>
            <div id="pending-submissions-list"></div>
          </section>

          <section
            class="card"
            style="background:linear-gradient(145deg,#042f2e 0%,#115e59 100%);color:#ffffff;border-color:transparent;"
          >
            <h2 class="card-title" style="color:#ffffff;margin-bottom:10px;">
              Gợi ý phát hiện SV cần hỗ trợ
            </h2>
            <div id="support-insights-body" style="font-size:13px;line-height:1.65;color:#ccfbf1;"></div>
            <div style="margin-top:12px;font-size:12px;font-weight:700;color:#5eead4;">
              Giải quyết vấn đề P3 của đề tài ✓
            </div>
          </section>
        </div>
      </div>
    `;

    bindFilterEvents();
    renderStudentTable();
    renderPendingList();
    renderSupportInsights(attentionList);
  }

  function bindFilterEvents() {
    document.querySelectorAll("#level-chip-group .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filterLevel = chip.getAttribute("data-level") || "ALL";
        document
          .querySelectorAll("#level-chip-group .chip")
          .forEach((c) => c.classList.toggle("active", c === chip));
        renderStudentTable();
      });
    });

    const attnBtn = document.getElementById("btn-filter-attention");
    attnBtn?.addEventListener("click", () => {
      state.onlyAttention = !state.onlyAttention;
      if (state.onlyAttention) {
        attnBtn.style.background = "var(--color-danger)";
        attnBtn.style.color = "#ffffff";
      } else {
        attnBtn.style.background = "var(--color-surface)";
        attnBtn.style.color = "var(--color-danger)";
      }
      renderStudentTable();
    });

    const inlineSearch = document.getElementById("td-inline-search");
    inlineSearch?.addEventListener("input", (e) => {
      state.searchQuery = e.target.value.trim().toLowerCase();
      const globalSearch = document.getElementById("lf-global-search");
      if (globalSearch && globalSearch.value !== e.target.value) {
        globalSearch.value = e.target.value;
      }
      renderStudentTable();
    });

    const statusSelect = document.getElementById("td-status-select");
    statusSelect?.addEventListener("change", (e) => {
      state.filterStatus = e.target.value;
      renderStudentTable();
    });

    const sortSelect = document.getElementById("td-sort-select");
    sortSelect?.addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderStudentTable();
    });
  }

  function getFilteredStudents() {
    let list = [...state.students];

    if (state.filterLevel !== "ALL") {
      list = list.filter((s) => s.level === state.filterLevel);
    }

    if (state.filterStatus !== "ALL") {
      list = list.filter((s) =>
        state.filterStatus === "disabled"
          ? s.status === "disabled"
          : s.status !== "disabled"
      );
    }

    if (state.onlyAttention) {
      list = list.filter(
        (s) =>
          s.status === "disabled" ||
          (s.streak ?? 0) === 0 ||
          (s.latestQuizScore !== null && s.latestQuizScore <= 7.5)
      );
    }

    if (state.searchQuery) {
      list = list.filter(
        (s) =>
          String(s.name).toLowerCase().includes(state.searchQuery) ||
          String(s.email).toLowerCase().includes(state.searchQuery) ||
          String(s.level).toLowerCase().includes(state.searchQuery)
      );
    }

    list.sort((a, b) => {
      if (state.sortBy === "streak_desc") return (b.streak ?? 0) - (a.streak ?? 0);
      if (state.sortBy === "score_desc") return (b.avgScore ?? -1) - (a.avgScore ?? -1);
      if (state.sortBy === "name_asc") return String(a.name).localeCompare(String(b.name));
      return (b.learnedCount ?? 0) - (a.learnedCount ?? 0);
    });

    return list;
  }

  function renderStudentTable() {
    const container = document.getElementById("student-table-container");
    if (!container) return;

    const filtered = getFilteredStudents();
    if (filtered.length === 0) {
      renderEmpty(
        container,
        `Không tìm thấy sinh viên phù hợp với bộ lọc hiện tại.
         <div style="margin-top:12px;">
           <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-student-filters">
             Xóa bộ lọc
           </button>
         </div>`
      );
      document
        .getElementById("btn-reset-student-filters")
        ?.addEventListener("click", resetFilters);
      return;
    }

    const levelBadgeClass = (lv) => {
      if (lv === "B2" || lv === "C1" || lv === "C2") return "badge-teal";
      if (lv === "B1") return "badge-info";
      return "badge-amber";
    };

    container.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Sinh viên</th>
              <th>Cấp độ</th>
              <th>Từ đã học</th>
              <th>Streak</th>
              <th>Điểm TB</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map((s) => {
                const isDisabled = s.status === "disabled";
                const streak = s.streak ?? 0;
                const streakColor =
                  streak >= 7
                    ? "var(--color-accent-hover)"
                    : streak > 0
                    ? "var(--color-primary)"
                    : "var(--color-danger)";
                const avgText =
                  s.avgScore !== null ? `${s.avgScore.toFixed(1)} / 10` : "Chưa có";
                return `
                  <tr style="${isDisabled ? "opacity:0.75;" : ""}">
                    <td>
                      <div class="flex items-center gap-3">
                        <span class="avatar-circle" style="width:34px;height:34px;font-size:12px;flex-shrink:0;">
                          ${getInitials(s.name)}
                        </span>
                        <div>
                          <div style="font-weight:700;color:var(--color-ink);">${escapeHtml(s.name)}</div>
                          <div style="font-size:12px;color:var(--color-text-muted);">${escapeHtml(s.email)}</div>
                        </div>
                      </div>
                    </td>
                    <td><span class="badge ${levelBadgeClass(s.level)}">${escapeHtml(s.level || "A2")}</span></td>
                    <td style="font-weight:700;">${s.learnedCount ?? 0} từ</td>
                    <td style="font-weight:700;color:${streakColor};">${streak} ngày</td>
                    <td style="font-weight:700;color:${s.avgScore !== null && s.avgScore >= 8 ? "var(--color-success)" : "var(--color-ink)"};">${avgText}</td>
                    <td>
                      ${
                        isDisabled
                          ? `<span class="badge badge-danger">Tạm khóa</span>`
                          : `<span class="badge badge-success">Hoạt động</span>`
                      }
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

  function renderPendingList() {
    const container = document.getElementById("pending-submissions-list");
    if (!container) return;

    if (state.pendingSubmissions.length === 0) {
      renderEmpty(container, "Tuyệt vời! Hiện không có bài nộp nào đang chờ chấm.");
      return;
    }

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${state.pendingSubmissions
          .map((sub) => {
            const isSpeaking = sub.assignmentType === "speaking";
            const boxBg = isSpeaking ? "var(--color-accent-soft)" : "var(--color-info-soft)";
            const boxBorder = isSpeaking ? "var(--color-accent)" : "var(--color-info)";
            const typeLabel = isSpeaking ? "Speaking" : "Writing";
            return `
              <article style="padding:14px;border-radius:var(--radius-md);background:${boxBg};border:1px solid ${boxBorder};">
                <div class="flex items-center justify-between gap-2 mb-1">
                  <strong style="font-size:14px;color:var(--color-ink);">
                    ${escapeHtml(sub.studentName)} · ${typeLabel}
                  </strong>
                  <span class="badge badge-neutral">${escapeHtml(sub.assignmentLevel)}</span>
                </div>
                <p style="font-size:12.5px;color:var(--color-text-secondary);margin-bottom:12px;">
                  ${escapeHtml(sub.assignmentTitle)}
                </p>
                <a href="teacher-grading.html?submissionId=${encodeURIComponent(sub.id)}" class="btn btn-primary btn-sm">
                  Chấm ngay →
                </a>
              </article>
            `;
          })
          .join("")}
      </div>
    `;
  }

  function renderSupportInsights(attentionList) {
    const box = document.getElementById("support-insights-body");
    if (!box) return;

    if (attentionList.length === 0) {
      box.innerHTML = `<p>Tất cả sinh viên trong lớp đều đang duy trì Streak ổn định và đạt điểm Quiz tốt.</p>`;
      return;
    }

    box.innerHTML = attentionList
      .map((s) => {
        if (s.status === "disabled") {
          return `<p style="margin-bottom:6px;">• <strong>${escapeHtml(s.name)} (${escapeHtml(s.level)})</strong>: Tài khoản đang tạm khóa (Streak 0) — cần liên hệ xác minh.</p>`;
        }
        if (s.latestQuizScore !== null && s.latestQuizScore <= 7.5) {
          return `<p style="margin-bottom:6px;">• <strong>${escapeHtml(s.name)} (${escapeHtml(s.level)})</strong>: Điểm Quiz gần nhất <strong>${s.latestQuizScore.toFixed(1)}</strong> — nên giao thêm bộ ôn tập củng cố.</p>`;
        }
        return `<p style="margin-bottom:6px;">• <strong>${escapeHtml(s.name)} (${escapeHtml(s.level)})</strong>: Chuỗi Streak hiện là 0 ngày — nên gửi nhắc nhở luyện tập.</p>`;
      })
      .join("");
  }

  function resetFilters() {
    state.filterLevel = "ALL";
    state.filterStatus = "ALL";
    state.onlyAttention = false;
    state.searchQuery = "";
    state.sortBy = "learned_desc";

    document
      .querySelectorAll("#level-chip-group .chip")
      .forEach((c) => c.classList.toggle("active", c.getAttribute("data-level") === "ALL"));

    const statusSelect = document.getElementById("td-status-select");
    if (statusSelect) statusSelect.value = "ALL";

    const attnBtn = document.getElementById("btn-filter-attention");
    if (attnBtn) {
      attnBtn.style.background = "var(--color-surface)";
      attnBtn.style.color = "var(--color-danger)";
    }

    const inlineSearch = document.getElementById("td-inline-search");
    if (inlineSearch) inlineSearch.value = "";

    const globalSearch = document.getElementById("lf-global-search");
    if (globalSearch) globalSearch.value = "";

    const sortSelect = document.getElementById("td-sort-select");
    if (sortSelect) sortSelect.value = "learned_desc";

    renderStudentTable();
  }

  loadDashboard();
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
