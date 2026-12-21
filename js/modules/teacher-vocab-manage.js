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
    topics: [],
    vocabSets: [],
    flashcards: [],
    selectedSetId: null,
    filterTopicId: "ALL",
    filterLevel: "ALL",
    showArchivedSets: false,
    showArchivedCards: false,
    searchQuery: "",
    cardSearchQuery: "",
  };

  renderAppShell({
    role: "teacher",
    activePage: "teacher-vocab-manage",
    pageTitle: "Quản lý Từ vựng & Flashcard",
    pageSubtitle: "Tạo/sửa/lưu trữ bộ từ vựng theo chủ đề & thẻ 2 mặt kèm phiên âm IPA",
    searchPlaceholder: "Tìm bộ từ, từ vựng, IPA, nghĩa...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      renderSetsList();
      renderCardsPanel();
    },
  });

  const root = document.getElementById("teacher-vocab-root");
  const modalSet = document.getElementById("modal-vocab-set");
  const formSet = document.getElementById("form-vocab-set");

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.getElementById(btn.getAttribute("data-close-modal"))?.classList.remove("is-open");
    });
  });

  function openSetModal(setObj) {
    formSet?.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
    formSet?.querySelectorAll(".form-error").forEach((el) => {
      el.textContent = "";
      el.classList.add("hidden");
    });
    const topicSelect = document.getElementById("set-topic");
    const activeTopics = state.topics.filter((t) => t.status !== "archived");
    topicSelect.innerHTML = activeTopics
      .map((t) => `<option value="${t.id}">${escapeHtml(t.name)} (${escapeHtml(t.level)})</option>`)
      .join("");

    if (setObj) {
      document.getElementById("modal-set-title").textContent = "Chỉnh sửa bộ từ vựng";
      document.getElementById("set-id").value = setObj.id;
      document.getElementById("set-title").value = setObj.title || "";
      topicSelect.value = String(setObj.topicId);
      document.getElementById("set-level").value = setObj.level || "B1";
      document.getElementById("set-status").value = setObj.status === "draft" ? "draft" : "published";
    } else {
      document.getElementById("modal-set-title").textContent = "Tạo bộ từ vựng mới";
      formSet.reset();
      document.getElementById("set-id").value = "";
    }
    modalSet?.classList.add("is-open");
  }

  formSet?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("set-id").value.trim();
    const title = document.getElementById("set-title").value.trim();
    const topicId = Number(document.getElementById("set-topic").value);
    const level = document.getElementById("set-level").value;
    const status = document.getElementById("set-status").value;

    if (!title || title.length < 3) {
      document.getElementById("set-title")?.classList.add("is-invalid");
      const err = document.getElementById("err-set-title");
      if (err) {
        err.textContent = "Tên bộ từ vựng phải có tối thiểu 3 ký tự.";
        err.classList.remove("hidden");
      }
      return;
    }

    try {
      if (id) {
        const updated = await api.update("vocabSets", id, { title, topicId, level, status });
        const idx = state.vocabSets.findIndex((s) => String(s.id) === String(id));
        if (idx !== -1 && updated) state.vocabSets[idx] = updated;
        showToast("Đã cập nhật bộ từ vựng!", "success");
      } else {
        const created = await api.create("vocabSets", { topicId, title, level, cardCount: 0, status });
        state.vocabSets.push(created);
        state.selectedSetId = created.id;
        showToast("Đã tạo bộ từ vựng mới!", "success");
      }
      modalSet?.classList.remove("is-open");
      renderPage();
    } catch {
      showToast("Không thể lưu bộ từ vựng.", "error");
    }
  });

  async function handleArchiveSet(id) {
    try {
      const updated = await api.archive("vocabSets", id);
      const idx = state.vocabSets.findIndex((s) => String(s.id) === String(id));
      if (idx !== -1 && updated) state.vocabSets[idx] = updated;
      showToast("Đã lưu trữ bộ từ vựng (Archive).", "success");
      renderPage();
    } catch {
      showToast("Không thể lưu trữ bộ từ vựng.", "error");
    }
  }

  async function handleRestoreSet(id) {
    try {
      const updated = await api.update("vocabSets", id, { status: "published" });
      const idx = state.vocabSets.findIndex((s) => String(s.id) === String(id));
      if (idx !== -1 && updated) state.vocabSets[idx] = updated;
      showToast("Đã khôi phục bộ từ vựng.", "success");
      renderPage();
    } catch {
      showToast("Không thể khôi phục bộ từ vựng.", "error");
    }
  }

  async function loadData() {
    renderLoading(root);
    try {
      const [topics, vocabSets, flashcards] = await Promise.all([
        api.getAll("topics"),
        api.getAll("vocabSets"),
        api.getAll("flashcards"),
      ]);

      state.topics = topics;
      state.vocabSets = vocabSets;
      state.flashcards = flashcards;

      if (!state.selectedSetId || !vocabSets.some((s) => String(s.id) === String(state.selectedSetId))) {
        const firstActive = vocabSets.find((s) => s.status !== "archived") || vocabSets[0];
        state.selectedSetId = firstActive ? firstActive.id : null;
      }

      renderPage();
    } catch {
      renderError(root, loadData);
    }
  }

  function getActiveCardCount(setId) {
    return state.flashcards.filter(
      (c) => String(c.setId) === String(setId) && c.status !== "archived"
    ).length;
  }

  function getTopicName(topicId) {
    const t = state.topics.find((item) => String(item.id) === String(topicId));
    return t ? t.name : `Chủ đề #${topicId}`;
  }

  function renderPage() {
    const activeSets = state.vocabSets.filter((s) => s.status !== "archived");
    const publishedSets = state.vocabSets.filter((s) => s.status === "published");
    const draftSets = state.vocabSets.filter((s) => s.status === "draft");
    const archivedSets = state.vocabSets.filter((s) => s.status === "archived");
    const activeCards = state.flashcards.filter((c) => c.status !== "archived");
    const activeTopics = state.topics.filter((t) => t.status !== "archived");
    const selectedSet = state.vocabSets.find((s) => String(s.id) === String(state.selectedSetId));

    root.innerHTML = `
      <section class="hero-banner">
        <div>
          <h1 class="text-h2" style="color:#ffffff;">Quản lý Bộ từ vựng &amp; Thẻ Flashcard</h1>
          <p>Xây dựng học liệu từ vựng chuẩn CEFR (A1–C2), đồng bộ tự động số thẻ (cardCount) và lưu trữ an toàn.</p>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button type="button" class="btn btn-accent" id="btn-open-new-set">+ Tạo bộ từ mới</button>
          <button type="button" class="btn btn-secondary" id="btn-open-new-card-hero">+ Thêm thẻ Flashcard</button>
        </div>
      </section>

      <section class="kpi-grid" aria-label="Thống kê học liệu từ vựng">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Bộ từ vựng</div>
            <div class="kpi-value" style="color:var(--color-primary);">${activeSets.length} bộ</div>
            <div class="kpi-meta">${publishedSets.length} xuất bản · ${draftSets.length} nháp · ${archivedSets.length} lưu trữ</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">📚</span>
        </article>
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Thẻ Flashcard hoạt động</div>
            <div class="kpi-value" style="color:var(--color-success);">${activeCards.length} thẻ</div>
            <div class="kpi-meta">Đủ phiên âm IPA, nghĩa &amp; câu ví dụ</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">🗂</span>
        </article>
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Chủ đề đào tạo</div>
            <div class="kpi-value" style="color:var(--color-info);">${activeTopics.length} chủ đề</div>
            <div class="kpi-meta">Đồng bộ từ bảng topics (db.json)</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">🏷</span>
        </article>
        <article class="kpi-card" style="border-color:var(--color-accent);background:var(--color-accent-soft);">
          <div>
            <div class="kpi-label" style="color:var(--color-accent-hover);">Bộ đang chọn</div>
            <div class="kpi-value" style="color:var(--color-accent-hover);" id="kpi-selected-count">
              ${selectedSet ? `${getActiveCardCount(selectedSet.id)} thẻ` : "0 thẻ"}
            </div>
            <div class="kpi-meta" id="kpi-selected-title">
              ${selectedSet ? escapeHtml(selectedSet.title) : "Chưa chọn bộ từ"}
            </div>
          </div>
          <span class="kpi-icon amber" aria-hidden="true">★</span>
        </article>
      </section>

      <div class="bento-grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);align-items:start;">
        <section class="card" aria-label="Danh sách bộ từ vựng">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <h2 class="card-title">Danh sách Bộ từ vựng</h2>
              <p class="text-caption">Chọn 1 bộ từ để quản lý thẻ Flashcard bên phải</p>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btn-add-set-inline">+ Thêm bộ từ</button>
          </div>

          <div class="filter-bar" style="flex-direction:column;align-items:stretch;gap:10px;">
            <div class="flex gap-2" style="flex-wrap:wrap;align-items:center;">
              <select id="vm-topic-filter" class="form-select" aria-label="Lọc theo chủ đề" style="min-height:36px;padding:6px 12px;flex:1;min-width:160px;font-size:13px;">
                <option value="ALL">Tất cả chủ đề (${activeTopics.length})</option>
                ${activeTopics
                  .map(
                    (t) =>
                      `<option value="${t.id}" ${String(state.filterTopicId) === String(t.id) ? "selected" : ""}>${escapeHtml(t.name)} (${escapeHtml(t.level)})</option>`
                  )
                  .join("")}
              </select>
              <label class="flex items-center gap-2" style="font-size:12.5px;color:var(--color-text-secondary);cursor:pointer;">
                <input type="checkbox" id="vm-show-archived-sets" ${state.showArchivedSets ? "checked" : ""} />
                <span>Hiện đã lưu trữ</span>
              </label>
            </div>

            <div class="chip-group" id="vm-level-chips" role="group" aria-label="Lọc bộ từ theo cấp độ CEFR">
              ${["ALL", "A2", "B1", "B2"]
                .map(
                  (lv) =>
                    `<button type="button" class="chip ${state.filterLevel === lv ? "active" : ""}" data-level="${lv}">${
                      lv === "ALL" ? "Tất cả cấp độ" : lv
                    }</button>`
                )
                .join("")}
            </div>
          </div>

          <div id="vocab-sets-container"></div>
        </section>

        <section class="card" aria-label="Danh sách thẻ Flashcard">
          <div id="flashcards-panel-root"></div>
        </section>
      </div>
    `;

    bindFilterEvents();
    renderSetsList();
    renderCardsPanel();
  }

  function bindFilterEvents() {
    document.getElementById("btn-open-new-set")?.addEventListener("click", () => openSetModal(null));
    document.getElementById("btn-add-set-inline")?.addEventListener("click", () => openSetModal(null));
    document.getElementById("vm-topic-filter")?.addEventListener("change", (e) => {
      state.filterTopicId = e.target.value;
      renderSetsList();
    });
    document.getElementById("vm-show-archived-sets")?.addEventListener("change", (e) => {
      state.showArchivedSets = e.target.checked;
      renderSetsList();
    });
    document.querySelectorAll("#vm-level-chips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filterLevel = chip.getAttribute("data-level") || "ALL";
        document
          .querySelectorAll("#vm-level-chips .chip")
          .forEach((c) => c.classList.toggle("active", c === chip));
        renderSetsList();
      });
    });
  }

  function getFilteredSets() {
    return state.vocabSets.filter((set) => {
      if (!state.showArchivedSets && set.status === "archived") return false;
      if (state.filterTopicId !== "ALL" && String(set.topicId) !== String(state.filterTopicId)) return false;
      if (state.filterLevel !== "ALL" && set.level !== state.filterLevel) return false;
      if (state.searchQuery) {
        const hay = `${set.title} ${getTopicName(set.topicId)} ${set.level}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });
  }

  function renderSetsList() {
    const container = document.getElementById("vocab-sets-container");
    if (!container) return;
    const filtered = getFilteredSets();
    if (filtered.length === 0) {
      renderEmpty(container, "Không tìm thấy bộ từ vựng nào phù hợp với bộ lọc.");
      return;
    }

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${filtered
          .map((set) => {
            const isSelected = String(set.id) === String(state.selectedSetId);
            const actualCount = getActiveCardCount(set.id);
            return `
              <article
                data-select-set="${set.id}"
                style="padding:14px 16px;border-radius:var(--radius-md);cursor:pointer;background:${
                  isSelected ? "var(--color-primary-bg)" : "var(--color-surface-subtle)"
                };border:${isSelected ? "2px solid var(--color-primary)" : "1px solid var(--color-border)"};"
              >
                <div class="flex items-center justify-between gap-2" style="margin-bottom:6px;">
                  <strong style="font-size:14.5px;color:var(--color-ink);">${escapeHtml(set.title)}</strong>
                  <span class="badge badge-teal">${escapeHtml(set.level || "B1")}</span>
                </div>
                <span style="font-size:12.5px;color:var(--color-text-muted);">
                  Chủ đề: <strong>${escapeHtml(getTopicName(set.topicId))}</strong> · <strong>${actualCount}</strong> thẻ
                </span>
                <div class="flex gap-2" style="margin-top:10px;flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-set="${set.id}" style="min-height:32px;padding:0 10px;font-size:12px;">Sửa bộ</button>
                  ${
                    set.status === "archived"
                      ? `<button type="button" class="btn btn-primary btn-sm" data-restore-set="${set.id}" style="min-height:32px;padding:0 10px;font-size:12px;">Khôi phục</button>`
                      : `<button type="button" class="btn btn-danger-soft btn-sm" data-archive-set="${set.id}" style="min-height:32px;padding:0 10px;font-size:12px;">Lưu trữ</button>`
                  }
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    container.querySelectorAll("[data-select-set]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        state.selectedSetId = el.getAttribute("data-select-set");
        renderSetsList();
        renderCardsPanel();
      });
    });
    container.querySelectorAll("[data-edit-set]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const found = state.vocabSets.find((s) => String(s.id) === String(btn.getAttribute("data-edit-set")));
        if (found) openSetModal(found);
      });
    });
    container.querySelectorAll("[data-archive-set]").forEach((btn) => {
      btn.addEventListener("click", () => handleArchiveSet(btn.getAttribute("data-archive-set")));
    });
    container.querySelectorAll("[data-restore-set]").forEach((btn) => {
      btn.addEventListener("click", () => handleRestoreSet(btn.getAttribute("data-restore-set")));
    });
  }

  function renderCardsPanel() {
    const panel = document.getElementById("flashcards-panel-root");
    if (!panel) return;
    const selectedSet = state.vocabSets.find((s) => String(s.id) === String(state.selectedSetId));
    if (!selectedSet) {
      renderEmpty(panel, "Hãy chọn một bộ từ vựng ở cột bên trái.");
      return;
    }

    const cards = state.flashcards.filter(
      (c) => String(c.setId) === String(selectedSet.id) && (state.showArchivedCards || c.status !== "archived")
    );
    panel.innerHTML = `
      <div class="card-header">
        <h2 class="card-title">Thẻ Flashcard: ${escapeHtml(selectedSet.title)}</h2>
        <span class="badge badge-info">${cards.length} thẻ</span>
      </div>
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${cards
          .map(
            (card) => `
          <article style="padding:14px;border-radius:var(--radius-md);background:var(--color-surface-subtle);border:1px solid var(--color-border);">
            <strong style="font-size:16px;color:var(--color-primary);">${escapeHtml(card.word)}</strong>
            <span style="font-size:13px;color:var(--color-text-muted);margin-left:8px;">${escapeHtml(card.ipa || "")}</span>
            <div style="font-size:13.5px;font-weight:700;margin-top:6px;">Nghĩa: ${escapeHtml(card.meaning)}</div>
            <p style="font-size:12.5px;color:var(--color-text-secondary);font-style:italic;margin-top:4px;">“${escapeHtml(card.example)}”</p>
          </article>`
          )
          .join("")}
      </div>
    `;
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
