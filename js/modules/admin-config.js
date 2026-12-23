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
  let topics = [];

  renderAppShell({
    role: "admin",
    activePage: "admin-config",
    pageTitle: "Cấu hình chương trình",
    pageSubtitle: "Quản lý danh mục chủ đề, thang cấp độ CEFR & loại bài luyện tập",
    searchPlaceholder: "Tìm chủ đề theo tên, mô tả hoặc cấp độ...",
  });

  const root = document.getElementById("admin-config-root");

  async function loadSummary() {
    renderLoading(root);
    try {
      topics = await api.getAll("topics");
      renderKpiOverview();
    } catch {
      renderError(root, loadSummary);
    }
  }

  function renderKpiOverview() {
    const activeTopics = topics.filter((t) => t.status !== "archived").length;
    const archivedTopics = topics.length - activeTopics;
    const summary = getSavedConfigSummary();

    root.innerHTML = `
      <section class="kpi-grid" aria-label="Tổng quan cấu hình">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Chủ đề đang mở</div>
            <div class="kpi-value">${activeTopics}</div>
            <div class="kpi-meta">Tổng ${topics.length} chủ đề trong db.json</div>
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

      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">1. Danh mục Chủ đề học tập (Topics)</h2>
            <p class="text-caption">Đã đồng bộ ${topics.length} chủ đề từ Mock API.</p>
          </div>
        </div>
        <div id="topics-table-host"></div>
      </section>
    `;
  }

  loadSummary();
}
