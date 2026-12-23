import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderError,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const CONFIG_STORAGE_KEY = "linguaflow_admin_config";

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
  };

  renderAppShell({
    role: "admin",
    activePage: "admin-config",
    pageTitle: "Cấu hình chương trình",
    pageSubtitle: "Quản lý danh mục chủ đề, thang cấp độ CEFR & loại bài luyện tập",
    searchPlaceholder: "Tìm chủ đề theo tên, mô tả hoặc cấp độ...",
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

      <!-- Section 1: Topics List -->
      <section class="card mb-4">
        <div class="card-header" style="flex-wrap:wrap;">
          <div>
            <h2 class="card-title">1. Danh mục Chủ đề học tập (Topics)</h2>
            <p class="text-caption">Theo dõi 6 chủ đề học liệu kèm số bộ từ vựng, bài nghe và bài Quiz liên kết</p>
          </div>
        </div>
        <div id="topics-table-host"></div>
      </section>
    `;

    renderTopicsTable();
  }

  function renderTopicsTable() {
    const host = document.getElementById("topics-table-host");
    if (!host) return;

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
            ${state.topics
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

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  loadData();
}
