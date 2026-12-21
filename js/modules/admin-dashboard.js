import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["admin"]);

if (sessionUser) {
  let state = {
    users: [],
    topics: [],
    vocabSets: [],
    listeningLessons: [],
    quizzes: [],
    submissions: [],
    progressLogs: [],
    logFilter: "all",
    chartMetric: "sessions",
    searchTerm: "",
  };

  renderAppShell({
    role: "admin",
    activePage: "admin-dashboard",
    pageTitle: "Tổng quan Quản trị",
    pageSubtitle: "Thống kê người dùng, kho học liệu & nhật ký hoạt động hệ thống",
    searchPlaceholder: "Tìm trong nhật ký hoạt động...",
    onSearch: (val) => {
      state.searchTerm = val.trim().toLowerCase();
      renderActivitySection();
    },
  });

  const root = document.getElementById("admin-dashboard-root");

  async function loadDashboard(showNotify = false) {
    renderLoading(root);
    try {
      const [
        users,
        topics,
        vocabSets,
        listeningLessons,
        quizzes,
        submissions,
        progressLogs,
      ] = await Promise.all([
        api.getAll("users"),
        api.getAll("topics"),
        api.getAll("vocabSets"),
        api.getAll("listeningLessons"),
        api.getAll("quizzes"),
        api.getAll("submissions"),
        api.getAll("progressLogs"),
      ]);

      state = {
        ...state,
        users,
        topics,
        vocabSets,
        listeningLessons,
        quizzes,
        submissions,
        progressLogs,
      };

      renderDashboard();
      if (showNotify) {
        showToast("Đã làm mới dữ liệu quản trị từ Mock API!", "success");
      }
    } catch {
      renderError(root, () => loadDashboard(false));
    }
  }

  function buildActivityLogs() {
    const userMap = new Map(state.users.map((u) => [String(u.id), u]));
    const logs = [];

    const activityLabels = {
      flashcard: "Ôn luyện Flashcard 2 mặt",
      listening: "Hoàn thành bài Luyện nghe",
      quiz: "Hoàn thành bài Trắc nghiệm Quiz",
      submission: "Nộp bài Nói/Viết",
    };

    state.progressLogs.forEach((p) => {
      const u = userMap.get(String(p.studentId));
      const actor = u ? u.name : `Sinh viên #${p.studentId}`;
      const scoreText = p.score != null ? ` · Điểm ${p.score}/10` : "";
      logs.push({
        id: `log-${p.id}`,
        type: "study",
        badge: "Học tập",
        badgeClass: "badge-teal",
        title: `${actor} — ${activityLabels[p.activityType] || p.activityType}`,
        detail: `Thời lượng ${p.durationMinutes || 15} phút${scoreText} · Trạng thái: ${p.status || "completed"}`,
        date: p.loggedAt || p.createdAt,
      });
    });

    state.submissions.forEach((s) => {
      const u = userMap.get(String(s.studentId));
      const actor = u ? u.name : `Sinh viên #${s.studentId}`;
      const isGraded = s.status === "graded" || s.score != null;
      logs.push({
        id: `sub-${s.id}`,
        type: "submission",
        badge: isGraded ? "Đã chấm" : "Chờ chấm",
        badgeClass: isGraded ? "badge-success" : "badge-amber",
        title: isGraded
          ? `Giảng viên chấm bài nộp #${s.id} của ${actor} (${s.score}/10)`
          : `${actor} gửi bài nộp #${s.id} chờ giảng viên chấm`,
        detail: s.feedback || s.content || "Tệp bài làm đã đồng bộ hệ thống.",
        date: s.gradedAt || s.submittedAt || s.createdAt,
      });
    });

    state.users
      .filter((u) => u.status === "disabled")
      .forEach((u) => {
        logs.push({
          id: `usr-${u.id}`,
          type: "account",
          badge: "Khóa TK",
          badgeClass: "badge-danger",
          title: `Tài khoản ${u.email} đang ở trạng thái tạm khóa`,
          detail: `Người dùng ${u.name} (${u.level}) bị chặn đăng nhập cho tới khi Quản trị viên mở khóa.`,
          date: u.updatedAt || u.createdAt,
        });
      });

    return logs.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }

  function getWeeklyActivityData() {
    const baseSessions = [4, 6, 5, 8, 7, 10, 6];
    const baseMinutes = [55, 80, 65, 110, 95, 140, 85];
    const totalLogs = state.progressLogs.length + state.submissions.length;
    const boost = Math.max(0, totalLogs - 10);

    const days = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
    return days.map((day, idx) => ({
      day,
      sessions: baseSessions[idx] + (idx === 5 ? boost : 0),
      minutes: baseMinutes[idx] + (idx === 5 ? boost * 15 : 0),
      isPeak: idx === 5,
    }));
  }

  function renderDashboard() {
    const totalUsers = state.users.length;
    const activeUsers = state.users.filter((u) => u.status !== "disabled").length;
    const lockedUsers = state.users.filter((u) => u.status === "disabled");

    const studentCount = state.users.filter((u) => u.role === "student").length;
    const teacherCount = state.users.filter((u) => u.role === "teacher").length;
    const adminCount = state.users.filter((u) => u.role === "admin").length;

    const activeTopics = state.topics.filter((t) => t.status !== "archived").length;
    const activeVocab = state.vocabSets.filter((v) => v.status !== "archived").length;
    const activeListening = state.listeningLessons.filter((l) => l.status !== "archived").length;
    const activeQuizzes = state.quizzes.filter((q) => q.status !== "archived").length;

    const studentPct = totalUsers ? Math.round((studentCount / totalUsers) * 100) : 0;
    const teacherPct = totalUsers ? Math.round((teacherCount / totalUsers) * 100) : 0;
    const adminPct = Math.max(0, 100 - studentPct - teacherPct);

    // SVG Donut Ring math (r = 52 -> circumference ≈ 326.73)
    const C = 2 * Math.PI * 52;
    const segStudent = (studentPct / 100) * C;
    const segTeacher = (teacherPct / 100) * C;
    const segAdmin = (adminPct / 100) * C;

    // CEFR Distribution across topics + vocabSets + listening + quizzes
    const allMaterials = [
      ...state.topics,
      ...state.vocabSets,
      ...state.listeningLessons,
      ...state.quizzes,
    ];
    const cefrLevels = ["A2", "B1", "B2"].map((lv) => {
      const count = allMaterials.filter((m) => m.level === lv).length;
      const pct = allMaterials.length ? Math.round((count / allMaterials.length) * 100) : 0;
      return { level: lv, count, pct };
    });

    root.innerHTML = `
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <div class="flex items-center gap-2" style="flex-wrap:wrap;margin-bottom:8px;">
            <span class="badge badge-amber">ADMIN CONSOLE · BTL-07</span>
            <span class="badge badge-teal">10 THỰC THỂ DB.JSON</span>
          </div>
          <h1 class="text-h2" style="color:#fff;">Bảng điều khiển Quản trị viên — ${escapeHtml(sessionUser.name)}</h1>
          <p>Giám sát ${totalUsers} tài khoản, ${activeTopics + activeVocab} chủ đề &amp; bộ từ vựng, ${activeListening + activeQuizzes} bài nghe &amp; Quiz toàn hệ thống LinguaFlow.</p>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-refresh-admin">Làm mới dữ liệu</button>
          <a class="btn btn-accent btn-sm" href="admin-user-management.html">Quản lý tài khoản →</a>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Chỉ số tổng quan hệ thống">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tổng người dùng</div>
            <div class="kpi-value">${totalUsers}</div>
            <div class="kpi-meta">${activeUsers} hoạt động · ${lockedUsers.length} tạm khóa</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Chủ đề &amp; Bộ từ</div>
            <div class="kpi-value">${activeTopics + activeVocab}</div>
            <div class="kpi-meta">${activeTopics} chủ đề · ${activeVocab} bộ từ vựng</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>
          </span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Bài nghe &amp; Quiz</div>
            <div class="kpi-value">${activeListening + activeQuizzes}</div>
            <div class="kpi-meta">${activeListening} bài nghe · ${activeQuizzes} bộ Quiz</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
          </span>
        </article>

        <a class="kpi-card" href="admin-user-management.html?status=disabled" style="color:inherit;">
          <div>
            <div class="kpi-label">Tài khoản tạm khóa</div>
            <div class="kpi-value" style="color:${lockedUsers.length > 0 ? "var(--color-danger)" : "var(--color-success)"};">${lockedUsers.length}</div>
            <div class="kpi-meta">${lockedUsers.length > 0 ? "Bấm để xem &amp; mở khóa →" : "Không có tài khoản bị khóa"}</div>
          </div>
          <span class="kpi-icon danger" aria-hidden="true">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
          </span>
        </a>
      </section>

      <!-- Bento Row 1: Weekly Activity Chart + Role Distribution Donut -->
      <div class="bento-grid-main">
        <section class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <h2 class="card-title">Hoạt động học tập 7 ngày gần nhất</h2>
              <p class="text-caption">Thống kê lượt học Flashcard, Nghe, Quiz và Nộp bài toàn hệ thống</p>
            </div>
            <div class="chip-group">
              <button type="button" class="chip ${state.chartMetric === "sessions" ? "active" : ""}" data-metric="sessions">Lượt học</button>
              <button type="button" class="chip ${state.chartMetric === "minutes" ? "active" : ""}" data-metric="minutes">Số phút</button>
            </div>
          </div>
          <div id="admin-weekly-chart"></div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Phân bổ vai trò tài khoản</h2>
              <p class="text-caption">Cơ cấu ${totalUsers} tài khoản trên LinguaFlow</p>
            </div>
            <span class="badge badge-teal">3 Vai trò</span>
          </div>

          <div class="flex items-center gap-4" style="justify-content:center;flex-wrap:wrap;margin:10px 0 16px;">
            <svg width="144" height="144" viewBox="0 0 144 144" aria-label="Biểu đồ tỷ lệ vai trò">
              <circle cx="72" cy="72" r="52" fill="none" stroke="var(--color-border)" stroke-width="18" />
              <circle cx="72" cy="72" r="52" fill="none" stroke="#0f766e" stroke-width="18"
                stroke-dasharray="${segStudent.toFixed(1)} ${C.toFixed(1)}"
                stroke-dashoffset="0" transform="rotate(-90 72 72)" />
              <circle cx="72" cy="72" r="52" fill="none" stroke="#0284c7" stroke-width="18"
                stroke-dasharray="${segTeacher.toFixed(1)} ${C.toFixed(1)}"
                stroke-dashoffset="${(-segStudent).toFixed(1)}" transform="rotate(-90 72 72)" />
              <circle cx="72" cy="72" r="52" fill="none" stroke="#d97706" stroke-width="18"
                stroke-dasharray="${segAdmin.toFixed(1)} ${C.toFixed(1)}"
                stroke-dashoffset="${(-(segStudent + segTeacher)).toFixed(1)}" transform="rotate(-90 72 72)" />
              <text x="72" y="68" text-anchor="middle" font-size="24" font-weight="800" fill="var(--color-ink)">${totalUsers}</text>
              <text x="72" y="86" text-anchor="middle" font-size="11" font-weight="600" fill="var(--color-text-muted)">Tài khoản</text>
            </svg>

            <div style="display:flex;flex-direction:column;gap:10px;min-width:170px;">
              <div class="flex items-center justify-between gap-3">
                <span class="flex items-center gap-2"><span style="width:10px;height:10px;border-radius:3px;background:#0f766e;display:inline-block;"></span>Sinh viên</span>
                <strong>${studentCount} (${studentPct}%)</strong>
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="flex items-center gap-2"><span style="width:10px;height:10px;border-radius:3px;background:#0284c7;display:inline-block;"></span>Giảng viên</span>
                <strong>${teacherCount} (${teacherPct}%)</strong>
              </div>
              <div class="flex items-center justify-between gap-3">
                <span class="flex items-center gap-2"><span style="width:10px;height:10px;border-radius:3px;background:#d97706;display:inline-block;"></span>Quản trị viên</span>
                <strong>${adminCount} (${adminPct}%)</strong>
              </div>
            </div>
          </div>

          ${
            lockedUsers.length > 0
              ? `<div class="alert alert-danger" style="margin-bottom:0;justify-content:space-between;flex-wrap:wrap;">
                  <span>Đang có <strong>${lockedUsers.length}</strong> tài khoản bị khóa (${escapeHtml(lockedUsers[0].email)}).</span>
                  <a href="admin-user-management.html?status=disabled" style="color:inherit;text-decoration:underline;font-weight:800;">Kiểm tra →</a>
                </div>`
              : `<div class="alert alert-success" style="margin-bottom:0;">Toàn bộ tài khoản hệ thống đang hoạt động bình thường.</div>`
          }
        </section>
      </div>

      <!-- Bento Row 2: Activity Log + CEFR Material Distribution -->
      <div class="bento-grid-main">
        <section class="card">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <h2 class="card-title">Nhật ký hoạt động hệ thống</h2>
              <p class="text-caption">Tổng hợp từ progressLogs, submissions và trạng thái tài khoản</p>
            </div>
            <div class="chip-group">
              <button type="button" class="chip ${state.logFilter === "all" ? "active" : ""}" data-log-filter="all">Tất cả</button>
              <button type="button" class="chip ${state.logFilter === "study" ? "active" : ""}" data-log-filter="study">Học tập</button>
              <button type="button" class="chip ${state.logFilter === "submission" ? "active" : ""}" data-log-filter="submission">Bài nộp</button>
              <button type="button" class="chip ${state.logFilter === "account" ? "active" : ""}" data-log-filter="account">Tài khoản</button>
            </div>
          </div>
          <div id="admin-activity-list"></div>
        </section>

        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Phân bổ học liệu theo CEFR</h2>
              <p class="text-caption">Tổng ${allMaterials.length} học liệu đang lưu hành</p>
            </div>
            <a class="btn btn-ghost btn-sm" href="admin-config.html">Cấu hình →</a>
          </div>

          <div style="display:flex;flex-direction:column;gap:14px;margin-bottom:18px;">
            ${cefrLevels
              .map(
                (item) => `
              <div>
                <div class="flex items-center justify-between mb-4" style="margin-bottom:6px;font-size:13px;">
                  <strong>Trình độ ${item.level}</strong>
                  <span class="text-muted">${item.count} học liệu (${item.pct}%)</span>
                </div>
                <div style="height:10px;border-radius:999px;background:var(--color-surface-subtle);border:1px solid var(--color-border);overflow:hidden;">
                  <div style="height:100%;width:${item.pct}%;border-radius:999px;background:${item.level === "B1" ? "var(--color-primary)" : item.level === "B2" ? "var(--color-accent)" : "var(--color-info)"};"></div>
                </div>
              </div>`
              )
              .join("")}
          </div>

          <div style="border-top:1px solid var(--color-border);padding-top:14px;display:flex;flex-direction:column;gap:8px;">
            <div class="text-caption" style="font-weight:700;text-transform:uppercase;">Lối tắt quản trị nhanh</div>
            <div class="flex gap-2" style="flex-wrap:wrap;">
              <a class="btn btn-primary btn-sm" href="admin-user-management.html">+ Quản lý User</a>
              <a class="btn btn-secondary btn-sm" href="admin-config.html">Cấu hình 6 Chủ đề</a>
              <a class="btn btn-secondary btn-sm" href="notifications.html">Xem thông báo</a>
            </div>
          </div>
        </section>
      </div>
    `;

    renderWeeklyChart();
    renderActivitySection();
    bindDashboardEvents();
  }

  function renderWeeklyChart() {
    const host = document.getElementById("admin-weekly-chart");
    if (!host) return;

    const data = getWeeklyActivityData();
    const key = state.chartMetric;
    const maxVal = Math.max(...data.map((d) => d[key]), 1);
    const unit = key === "sessions" ? "lượt" : "phút";

    host.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px;align-items:end;height:210px;padding:18px 8px 6px;">
        ${data
          .map((d) => {
            const pct = Math.max(16, Math.round((d[key] / maxVal) * 100));
            return `
              <div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:6px;">
                <span style="font-size:11.5px;font-weight:800;color:${d.isPeak ? "var(--color-accent)" : "var(--color-ink)"};">${d[key]}</span>
                <div title="${d.day}: ${d[key]} ${unit}" style="width:100%;max-width:44px;height:${pct}%;border-radius:10px 10px 4px 4px;background:${
                  d.isPeak
                    ? "linear-gradient(180deg,#f59e0b 0%,#d97706 100%)"
                    : "linear-gradient(180deg,#14b8a6 0%,#0f766e 100%)"
                };transition:height 0.25s ease;"></div>
                <span style="font-size:12px;font-weight:700;color:${d.isPeak ? "var(--color-accent)" : "var(--color-text-muted)"};">${d.day}</span>
              </div>`;
          })
          .join("")}
      </div>
      <div class="flex items-center justify-between text-caption" style="padding-top:10px;border-top:1px solid var(--color-border);flex-wrap:wrap;gap:8px;">
        <span>Đỉnh hoạt động tuần: <strong>Thứ 7 (${data[5][key]} ${unit})</strong></span>
        <span>Tổng 7 ngày: <strong>${data.reduce((sum, x) => sum + x[key], 0)} ${unit}</strong></span>
      </div>
    `;
  }

  function renderActivitySection() {
    const host = document.getElementById("admin-activity-list");
    if (!host) return;

    const logs = buildActivityLogs().filter((item) => {
      if (state.logFilter !== "all" && item.type !== state.logFilter) return false;
      if (state.searchTerm) {
        const hay = `${item.title} ${item.detail} ${item.badge}`.toLowerCase();
        if (!hay.includes(state.searchTerm)) return false;
      }
      return true;
    });

    if (logs.length === 0) {
      renderEmpty(host, "Không tìm thấy nhật ký hoạt động nào phù hợp với bộ lọc.");
      return;
    }

    host.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${logs
          .slice(0, 7)
          .map(
            (item) => `
          <div style="padding:12px 14px;border:1px solid var(--color-border);border-radius:var(--radius-md);background:var(--color-surface-subtle);">
            <div class="flex items-center justify-between gap-2" style="margin-bottom:4px;flex-wrap:wrap;">
              <span class="badge ${item.badgeClass}">${item.badge}</span>
              <span class="text-caption">${formatDate(item.date)}</span>
            </div>
            <div style="font-size:13.5px;font-weight:700;color:var(--color-ink);margin-bottom:2px;">${escapeHtml(item.title)}</div>
            <div class="text-caption">${escapeHtml(item.detail)}</div>
          </div>`
          )
          .join("")}
      </div>
    `;
  }

  function bindDashboardEvents() {
    const refreshBtn = document.getElementById("btn-refresh-admin");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => loadDashboard(true));
    }

    root.querySelectorAll("[data-metric]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.chartMetric = btn.dataset.metric;
        root.querySelectorAll("[data-metric]").forEach((b) =>
          b.classList.toggle("active", b.dataset.metric === state.chartMetric)
        );
        renderWeeklyChart();
      });
    });

    root.querySelectorAll("[data-log-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.logFilter = btn.dataset.logFilter;
        root.querySelectorAll("[data-log-filter]").forEach((b) =>
          b.classList.toggle("active", b.dataset.logFilter === state.logFilter)
        );
        renderActivitySection();
      });
    });
  }

  function formatDate(iso) {
    if (!iso) return "Gần đây";
    try {
      return new Date(iso).toLocaleDateString("vi-VN");
    } catch {
      return "Gần đây";
    }
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  loadDashboard(false);
}
