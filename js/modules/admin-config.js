import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const CONFIG_STORAGE_KEY = "linguaflow_admin_config";
const ALL_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const DEFAULT_CONFIG = {
  cefrLevels: [
    { code: "A1", label: "Nhập môn (Beginner)", targetWords: 150, enabled: true },
    { code: "A2", label: "Sơ cấp (Elementary)", targetWords: 300, enabled: true },
    { code: "B1", label: "Trung cấp (Intermediate)", targetWords: 500, enabled: true },
    { code: "B2", label: "Trung cao cấp (Upper-Int)", targetWords: 800, enabled: true },
    { code: "C1", label: "Cao cấp (Advanced)", targetWords: 1200, enabled: true },
    { code: "C2", label: "Thành thạo (Proficiency)", targetWords: 1600, enabled: false },
  ],
  practiceTypes: [
    {
      key: "flashcard",
      name: "Flashcard 2 mặt & IPA",
      desc: "Lật thẻ 3D, phát âm giọng đọc chuẩn và đánh dấu Ghi nhớ / Cần ôn.",
      badge: "Mục 11 · #1",
      enabled: true,
    },
    {
      key: "listening",
      name: "Luyện nghe điền từ & Transcript",
      desc: "Audio phân cấp theo trình độ, điền chỗ trống và đối chiếu từng câu.",
      badge: "Mục 11 · #2",
      enabled: true,
    },
    {
      key: "quiz",
      name: "Trắc nghiệm Quiz giải thích sai",
      desc: "Đếm giờ làm bài, chấm ngay và hiển thị giải thích rõ nguyên nhân đúng/sai.",
      badge: "Mục 11 · #3",
      enabled: true,
    },
    {
      key: "submission",
      name: "Nộp bài Nói / Viết & Chấm Rubric",
      desc: "Ghi âm mô phỏng hoặc soạn bài viết để Giảng viên chấm điểm & phản hồi.",
      badge: "Tương tác GV",
      enabled: true,
    },
  ],
};

function loadSystemConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_CONFIG);
    const parsed = JSON.parse(raw);
    return {
      cefrLevels: Array.isArray(parsed.cefrLevels) ? parsed.cefrLevels : structuredClone(DEFAULT_CONFIG.cefrLevels),
      practiceTypes: Array.isArray(parsed.practiceTypes) ? parsed.practiceTypes : structuredClone(DEFAULT_CONFIG.practiceTypes),
    };
  } catch {
    return structuredClone(DEFAULT_CONFIG);
  }
}

function saveSystemConfig(cfg) {
  localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
}

const sessionUser = requireRole(["admin"]);

if (sessionUser) {
  const state = {
    topics: [],
    vocabSets: [],
    listeningLessons: [],
    quizzes: [],
    config: loadSystemConfig(),
    statusFilter: "all",
    levelFilter: "all",
    searchTerm: "",
    editingTopic: null,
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
    const enabledLevels = state.config.cefrLevels.filter((l) => l.enabled).length;
    const enabledPractices = state.config.practiceTypes.filter((p) => p.enabled).length;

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
            <div class="kpi-value">${enabledLevels} / ${state.config.cefrLevels.length}</div>
            <div class="kpi-meta">Thang chuẩn Châu Âu A1–C2</div>
          </div>
          <span class="kpi-icon info">CE</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Loại bài luyện bật</div>
            <div class="kpi-value">${enabledPractices} / ${state.config.practiceTypes.length}</div>
            <div class="kpi-meta">Đồng bộ LocalStorage hệ thống</div>
          </div>
          <span class="kpi-icon success">✓</span>
        </article>
      </section>

      <!-- Section 1: Topics CRUD -->
      <section class="card mb-4">
        <div class="card-header" style="flex-wrap:wrap;">
          <div>
            <h2 class="card-title">1. Danh mục Chủ đề học tập (Topics)</h2>
            <p class="text-caption">Thêm, chỉnh sửa cấp độ/mô tả hoặc lưu trữ mềm (Archive) chủ đề học liệu</p>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btn-new-topic">+ Thêm chủ đề mới</button>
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

      <!-- Section 2: CEFR Levels & Practice Types -->
      <div class="bento-grid">
        <!-- CEFR Config Card -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">2. Cấu hình thang cấp độ CEFR</h2>
              <p class="text-caption">Bật/tắt cấp độ hiển thị và điều chỉnh mục tiêu số từ chuẩn</p>
            </div>
            <span class="badge badge-info">A1 → C2</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
            ${state.config.cefrLevels
              .map(
                (lv, idx) => `
              <div class="flex items-center justify-between gap-3" style="padding:10px 12px;border:1px solid var(--color-border);border-radius:var(--radius-md);background:var(--color-surface-subtle);">
                <div class="flex items-center gap-3" style="min-width:0;">
                  <span class="badge ${lv.enabled ? "badge-teal" : "badge-neutral"}" style="min-width:40px;justify-content:center;">${lv.code}</span>
                  <div style="min-width:0;">
                    <div style="font-size:13.5px;font-weight:700;color:var(--color-ink);">${escapeHtml(lv.label)}</div>
                    <div class="text-caption">Mục tiêu chuẩn: ${lv.targetWords} từ vựng</div>
                  </div>
                </div>
                <div class="flex items-center gap-2">
                  <input type="number" class="form-control" data-cefr-words="${idx}" value="${lv.targetWords}" min="50" max="5000" step="50" aria-label="Số từ mục tiêu ${lv.code}" style="min-height:34px;width:84px;padding:4px 8px;font-size:12.5px;" />
                  <label class="toggle-switch" title="Bật/tắt cấp độ ${lv.code}">
                    <input type="checkbox" data-cefr-toggle="${idx}" ${lv.enabled ? "checked" : ""} />
                    <span class="toggle-slider"></span>
                  </label>
                </div>
              </div>`
              )
              .join("")}
          </div>
        </section>

        <!-- Practice Types Config Card -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">3. Loại hình bài luyện tập</h2>
              <p class="text-caption">Quản lý các phân hệ học liệu được kích hoạt trên LinguaFlow</p>
            </div>
            <span class="badge badge-amber">4 Kỹ năng</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:16px;">
            ${state.config.practiceTypes
              .map(
                (pt, idx) => `
              <div class="flex items-center justify-between gap-3" style="padding:12px 14px;border:1px solid var(--color-border);border-radius:var(--radius-md);background:var(--color-surface-subtle);">
                <div style="min-width:0;">
                  <div class="flex items-center gap-2" style="margin-bottom:3px;flex-wrap:wrap;">
                    <strong style="font-size:13.5px;color:var(--color-ink);">${escapeHtml(pt.name)}</strong>
                    <span class="badge badge-teal" style="font-size:10.5px;">${pt.badge}</span>
                  </div>
                  <div class="text-caption">${escapeHtml(pt.desc)}</div>
                </div>
                <label class="toggle-switch" title="Bật/tắt ${escapeHtml(pt.name)}">
                  <input type="checkbox" data-practice-toggle="${idx}" ${pt.enabled ? "checked" : ""} />
                  <span class="toggle-slider"></span>
                </label>
              </div>`
              )
              .join("")}
          </div>

          <div class="flex items-center justify-between gap-2" style="padding-top:12px;border-top:1px solid var(--color-border);flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-config">Khôi phục mặc định</button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-save-config">Lưu cấu hình hệ thống</button>
          </div>
        </section>
      </div>

      <!-- Create / Edit Topic Modal -->
      <div class="modal-backdrop" id="topic-modal" role="dialog" aria-modal="true" aria-labelledby="topic-modal-title">
        <div class="modal">
          <div class="modal-header">
            <h2 class="text-h3" id="topic-modal-title">Thêm chủ đề mới</h2>
            <button type="button" class="icon-btn" id="btn-close-topic-modal" aria-label="Đóng">✕</button>
          </div>

          <form id="topic-form" novalidate>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label" for="tp-name">Tên chủ đề <span style="color:var(--color-danger);">*</span></label>
                <input class="form-control" id="tp-name" type="text" placeholder="VD: Giao tiếp học thuật" required />
                <div class="form-error hidden" id="err-tp-name"></div>
              </div>
              <div class="form-group">
                <label class="form-label" for="tp-level">Cấp độ CEFR</label>
                <select class="form-select" id="tp-level">
                  ${ALL_LEVELS.map((lv) => `<option value="${lv}">${lv}</option>`).join("")}
                </select>
              </div>
            </div>

            <div class="form-group">
              <label class="form-label" for="tp-desc">Mô tả chủ đề <span style="color:var(--color-danger);">*</span></label>
              <textarea class="form-textarea" id="tp-desc" placeholder="Mô tả nội dung từ vựng, tình huống giao tiếp của chủ đề..."></textarea>
              <div class="form-error hidden" id="err-tp-desc"></div>
            </div>

            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" for="tp-status">Trạng thái</label>
              <select class="form-select" id="tp-status">
                <option value="active">Đang hoạt động (active)</option>
                <option value="archived">Lưu trữ (archived)</option>
              </select>
            </div>

            <div class="modal-footer">
              <button type="button" class="btn btn-secondary btn-sm" id="btn-cancel-topic">Hủy</button>
              <button type="submit" class="btn btn-primary btn-sm" id="btn-submit-topic">Lưu chủ đề</button>
            </div>
          </form>
        </div>
      </div>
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
              <th style="text-align:right;">Hành động</th>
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
                    <td style="text-align:right;white-space:nowrap;">
                      <button type="button" class="btn btn-secondary btn-sm" data-edit-topic="${t.id}">Sửa</button>
                      ${
                        isArchived
                          ? `<button type="button" class="btn btn-primary btn-sm" data-restore-topic="${t.id}">Mở lại</button>`
                          : `<button type="button" class="btn btn-danger-soft btn-sm" data-archive-topic="${t.id}">Lưu trữ</button>`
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

    host.querySelectorAll("[data-edit-topic]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = state.topics.find((t) => String(t.id) === String(btn.dataset.editTopic));
        if (found) openTopicModal(found);
      });
    });

    host.querySelectorAll("[data-archive-topic]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.archiveTopic;
        btn.disabled = true;
        try {
          await api.archive("topics", id);
          showToast("Đã chuyển chủ đề sang trạng thái Lưu trữ (Archive).", "success");
          await loadData();
        } catch {
          showToast("Không thể lưu trữ chủ đề!", "error");
          btn.disabled = false;
        }
      });
    });

    host.querySelectorAll("[data-restore-topic]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.dataset.restoreTopic;
        btn.disabled = true;
        try {
          await api.update("topics", id, { status: "active" });
          showToast("Đã mở lại chủ đề thành công!", "success");
          await loadData();
        } catch {
          showToast("Không thể mở lại chủ đề!", "error");
          btn.disabled = false;
        }
      });
    });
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

    document.getElementById("btn-new-topic").addEventListener("click", () => openTopicModal(null));
    document.getElementById("btn-close-topic-modal").addEventListener("click", closeTopicModal);
    document.getElementById("btn-cancel-topic").addEventListener("click", closeTopicModal);
    document.getElementById("topic-modal").addEventListener("click", (e) => {
      if (e.target.id === "topic-modal") closeTopicModal();
    });

    document.getElementById("topic-form").addEventListener("submit", handleTopicSubmit);

    document.getElementById("btn-save-config").addEventListener("click", () => {
      state.config.cefrLevels.forEach((lv, idx) => {
        const toggle = root.querySelector(`[data-cefr-toggle="${idx}"]`);
        const words = root.querySelector(`[data-cefr-words="${idx}"]`);
        if (toggle) lv.enabled = toggle.checked;
        if (words) lv.targetWords = Math.max(50, Number(words.value) || lv.targetWords);
      });

      state.config.practiceTypes.forEach((pt, idx) => {
        const toggle = root.querySelector(`[data-practice-toggle="${idx}"]`);
        if (toggle) pt.enabled = toggle.checked;
      });

      saveSystemConfig(state.config);
      showToast("Đã lưu cấu hình cấp độ CEFR & loại bài luyện!", "success");
      renderPage();
    });

    document.getElementById("btn-reset-config").addEventListener("click", () => {
      state.config = structuredClone(DEFAULT_CONFIG);
      saveSystemConfig(state.config);
      showToast("Đã khôi phục cấu hình chương trình mặc định!", "success");
      renderPage();
    });
  }

  function openTopicModal(topic) {
    state.editingTopic = topic;
    clearTopicErrors();

    const title = document.getElementById("topic-modal-title");
    if (topic) {
      title.textContent = `Chỉnh sửa chủ đề #${topic.id}`;
      document.getElementById("tp-name").value = topic.name || "";
      document.getElementById("tp-level").value = topic.level || "B1";
      document.getElementById("tp-desc").value = topic.description || "";
      document.getElementById("tp-status").value = topic.status === "archived" ? "archived" : "active";
    } else {
      title.textContent = "Thêm chủ đề mới";
      document.getElementById("topic-form").reset();
      document.getElementById("tp-level").value = "B1";
      document.getElementById("tp-status").value = "active";
    }

    document.getElementById("topic-modal").classList.add("is-open");
    document.getElementById("tp-name").focus();
  }

  function closeTopicModal() {
    document.getElementById("topic-modal").classList.remove("is-open");
    state.editingTopic = null;
  }

  async function handleTopicSubmit(e) {
    e.preventDefault();
    clearTopicErrors();

    const nameEl = document.getElementById("tp-name");
    const levelEl = document.getElementById("tp-level");
    const descEl = document.getElementById("tp-desc");
    const statusEl = document.getElementById("tp-status");

    const name = nameEl.value.trim();
    const level = levelEl.value;
    const description = descEl.value.trim();
    const status = statusEl.value;

    let ok = true;
    if (name.length < 2) {
      setTopicError(nameEl, "err-tp-name", "Tên chủ đề phải có ít nhất 2 ký tự.");
      ok = false;
    } else {
      const dup = state.topics.find(
        (t) =>
          t.name.toLowerCase() === name.toLowerCase() &&
          (!state.editingTopic || String(t.id) !== String(state.editingTopic.id))
      );
      if (dup) {
        setTopicError(nameEl, "err-tp-name", "Tên chủ đề này đã tồn tại.");
        ok = false;
      }
    }

    if (description.length < 10) {
      setTopicError(descEl, "err-tp-desc", "Mô tả chủ đề cần ít nhất 10 ký tự.");
      ok = false;
    }

    if (!ok) return;

    const btn = document.getElementById("btn-submit-topic");
    btn.disabled = true;
    btn.textContent = "Đang lưu...";

    try {
      if (state.editingTopic) {
        await api.update("topics", state.editingTopic.id, { name, level, description, status });
        showToast(`Đã cập nhật chủ đề "${name}"!`, "success");
      } else {
        await api.create("topics", { name, level, description, status });
        showToast(`Đã thêm chủ đề "${name}" thành công!`, "success");
      }
      closeTopicModal();
      await loadData();
    } catch {
      showToast("Không thể lưu chủ đề. Vui lòng thử lại!", "error");
      btn.disabled = false;
      btn.textContent = "Lưu chủ đề";
    }
  }

  function setTopicError(input, errId, msg) {
    input.classList.add("is-invalid");
    const el = document.getElementById(errId);
    if (el) {
      el.textContent = msg;
      el.classList.remove("hidden");
    }
  }

  function clearTopicErrors() {
    ["tp-name", "tp-desc"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.classList.remove("is-invalid");
    });
    ["err-tp-name", "err-tp-desc"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = "";
        el.classList.add("hidden");
      }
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
