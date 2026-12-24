import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const CONFIG_STORAGE_KEY = "linguaflow_admin_config";
const ALL_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const DEFAULT_COUNTS = {
  enabledLevels: 5,
  totalLevels: 6,
  enabledPractices: 4,
  totalPractices: 4,
};

function getSavedConfigSummary() {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_COUNTS;
    const parsed = JSON.parse(raw);
    const cefr = Array.isArray(parsed.cefrLevels) ? parsed.cefrLevels : [];
    const prac = Array.isArray(parsed.practiceTypes) ? parsed.practiceTypes : [];
    return {
      enabledLevels: cefr.length ? cefr.filter((l) => l.enabled).length : DEFAULT_COUNTS.enabledLevels,
      totalLevels: cefr.length || DEFAULT_COUNTS.totalLevels,
      enabledPractices: prac.length ? prac.filter((p) => p.enabled).length : DEFAULT_COUNTS.enabledPractices,
      totalPractices: prac.length || DEFAULT_COUNTS.totalPractices,
    };
  } catch {
    return DEFAULT_COUNTS;
  }
}

const sessionUser = requireRole(["admin"]);

if (sessionUser) {
  const state = {
    topics: [],
    vocabSets: [],
    listeningLessons: [],
    quizzes: [],
    statusFilter: "all",
    levelFilter: "all",
    searchTerm: "",
  };

  renderAppShell({
    role: "admin",
    activePage: "admin-config",
    pageTitle: "Cấu hình chương trình",
    pageSubtitle: "Quản lý danh mục chủ đề, thang cấp độ CEFR & loại bài luyện tập",
    searchPlaceholder: "Tìm chủ đề theo tên, mô tả hoặc cấp độ...",
    onSearch: (val) => {
      state.searchTerm = val.trim().toLowerCase();
      renderTopicsTable();
    },
  });

  const root = document.getElementById("admin-config-root");

  async function loadData() {
    renderLoading(root);
    try {
      const [topics, vocabSets, listeningLessons, quizzes] = await Promise.all([
        api.getAll("topics"),
        api.getAll("vocabSets"),
        api.getAll("listeningLessons"),
        api.getAll("quizzes"),
      ]);
      state.topics = topics;
      state.vocabSets = vocabSets;
      state.listeningLessons = listeningLessons;
      state.quizzes = quizzes;
      renderPage();
    } catch {
      renderError(root, loadData);
    }
  }

  function renderPage() {
    const activeTopics = state.topics.filter((t) => t.status !== "archived").length;
    const archivedTopics = state.topics.length - activeTopics;
    const summary = getSavedConfigSummary();

    root.innerHTML = `
      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Tổng quan cấu hình">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Chủ đề đang mở</div>
            <div class="kpi-value">${activeTopics}</div>
            <div class="kpi-meta">Tổng ${state.topics.length} chủ đề trong db.json</div>
          </div>
          <span class="kpi-icon">CD</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Chủ đề lưu trữ</div>
            <div class="kpi-value" style="color:${archivedTopics > 0 ? "var(--color-accent)" : "var(--color-ink)"};">${archivedTopics}</div>
            <div class="kpi-meta">Ẩn mềm (Archive), không xóa cứng</div>
          </div>
          <span class="kpi-icon amber">AR</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Cấp độ CEFR mở</div>
            <div class="kpi-value">${summary.enabledLevels} / ${summary.totalLevels}</div>
            <div class="kpi-meta">Thang chuẩn Châu Âu A1–C2</div>
          </div>
          <span class="kpi-icon info">CE</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Loại bài luyện bật</div>
            <div class="kpi-value">${summary.enabledPractices} / ${summary.totalPractices}</div>
            <div class="kpi-meta">Đồng bộ LocalStorage hệ thống</div>
          </div>
          <span class="kpi-icon success">✓</span>
        </article>
      </section>

      <!-- Section 1: Topics List & Filters -->
      <section class="card mb-4">
        <div class="card-header" style="flex-wrap:wrap;">
          <div>
            <h2 class="card-title">1. Danh mục Chủ đề học tập (Topics)</h2>
            <p class="text-caption">Theo dõi, tìm kiếm và lọc chủ đề học liệu theo trạng thái & cấp độ CEFR</p>
          </div>
        </div>

        <div class="filter-bar">
          <div class="chip-group" role="tablist" aria-label="Lọc trạng thái chủ đề">
            <button type="button" class="chip ${state.statusFilter === "all" ? "active" : ""}" data-status="all">Tất cả (${state.topics.length})</button>
            <button type="button" class="chip ${state.statusFilter === "active" ? "active" : ""}" data-status="active">Đang mở (${activeTopics})</button>
            <button type="button" class="chip ${state.statusFilter === "archived" ? "active" : ""}" data-status="archived">Lưu trữ (${archivedTopics})</button>
          </div>

          <select class="form-select" id="topic-level-filter" aria-label="Lọc theo cấp độ CEFR" style="min-height:38px;width:auto;padding:6px 12px;font-size:13px;">
            <option value="all" ${state.levelFilter === "all" ? "selected" : ""}>Tất cả cấp độ CEFR</option>
            ${ALL_LEVELS.map(
              (lv) => `<option value="${lv}" ${state.levelFilter === lv ? "selected" : ""}>Cấp độ ${lv}</option>`
            ).join("")}
          </select>
        </div>

        <div id="topics-table-host"></div>
      </section>
    `;

    renderTopicsTable();
    bindPageEvents();
  }

  function renderTopicsTable() {
    const host = document.getElementById("topics-table-host");
    if (!host) return;

    const filtered = state.topics.filter((t) => {
      const st = t.status === "archived" ? "archived" : "active";
      if (state.statusFilter !== "all" && st !== state.statusFilter) return false;
      if (state.levelFilter !== "all" && t.level !== state.levelFilter) return false;
      if (state.searchTerm) {
        const hay = `${t.name} ${t.description} ${t.level}`.toLowerCase();
        if (!hay.includes(state.searchTerm)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      renderEmpty(host, "Không tìm thấy chủ đề nào khớp bộ lọc hiện tại.");
      return;
    }

    host.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Chủ đề</th>
              <th>Cấp độ</th>
              <th>Học liệu liên kết</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map((t) => {
                const isArchived = t.status === "archived";
                const vCount = state.vocabSets.filter((v) => String(v.topicId) === String(t.id)).length;
                const lCount = state.listeningLessons.filter((l) => String(l.topicId) === String(t.id)).length;
                const qCount = state.quizzes.filter((q) => String(q.topicId) === String(t.id)).length;

                return `
                  <tr style="opacity:${isArchived ? "0.72" : "1"};">
                    <td>
                      <div style="font-weight:800;color:var(--color-ink);margin-bottom:2px;">${escapeHtml(t.name)}</div>
                      <div class="text-caption" style="max-width:420px;">${escapeHtml(t.description || "")}</div>
                    </td>
                    <td><span class="badge badge-teal">${escapeHtml(t.level || "B1")}</span></td>
                    <td>
                      <div class="text-caption" style="font-weight:600;color:var(--color-text-secondary);">
                        ${vCount} bộ từ · ${lCount} bài nghe · ${qCount} Quiz
                      </div>
                    </td>
                    <td>
                      ${
                        isArchived
                          ? '<span class="badge badge-neutral">Lưu trữ</span>'
                          : '<span class="badge badge-success">Đang mở</span>'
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

  function bindPageEvents() {
    root.querySelectorAll("[data-status]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.statusFilter = btn.dataset.status;
        root.querySelectorAll("[data-status]").forEach((b) =>
          b.classList.toggle("active", b.dataset.status === state.statusFilter)
        );
        renderTopicsTable();
      });
    });

    const levelSel = document.getElementById("topic-level-filter");
    levelSel.addEventListener("change", () => {
      state.levelFilter = levelSel.value;
      renderTopicsTable();
    });
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  loadData();
}
