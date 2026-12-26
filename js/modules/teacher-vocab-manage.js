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
  const SETTINGS_KEY = "linguaflow_settings";
  let activeUtterance = null;
  let speakTimer = null;

  function getDefaultAudioSpeed() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      const rate = Number(parsed?.audioSpeed);
      if (Number.isFinite(rate) && rate >= 0.5 && rate <= 2.0) return rate;
    } catch {
      // Ignore malformed settings JSON
    }
    return 1.0;
  }

  function pickEnglishVoice() {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) return null;
    return (
      voices.find((v) => v.localService && /^en[-_]US$/i.test(v.lang)) ||
      voices.find((v) => v.localService && /^en/i.test(v.lang)) ||
      voices.find((v) => /^en[-_]US$/i.test(v.lang)) ||
      voices.find((v) => /^en/i.test(v.lang)) ||
      null
    );
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", pickEnglishVoice);
  }

  function speakEnglish(text) {
    if (!("speechSynthesis" in window)) {
      showToast(`Phát âm mẫu: ${text}`, "success");
      return;
    }
    const displayRate = getDefaultAudioSpeed();
    const engineRate =
      displayRate <= 0.8
        ? Math.max(0.45, Number((displayRate * 0.65).toFixed(2)))
        : displayRate >= 1.2
          ? Number((displayRate * 1.12).toFixed(2))
          : displayRate;

    if (speakTimer) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    window.speechSynthesis.cancel();

    const voice = pickEnglishVoice();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = voice?.lang || "en-US";
    if (voice) utter.voice = voice;
    utter.rate = engineRate;
    activeUtterance = utter;

    speakTimer = setTimeout(() => {
      speakTimer = null;
      window.speechSynthesis.speak(utter);
    }, 40);

    showToast(`Đang phát âm (${displayRate}x): "${text}"`, "success");
  }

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

  // Modal Elements
  const modalSet = document.getElementById("modal-vocab-set");
  const formSet = document.getElementById("form-vocab-set");
  const modalCard = document.getElementById("modal-flashcard");
  const formCard = document.getElementById("form-flashcard");

  // Close modal handlers
  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeModal(btn.getAttribute("data-close-modal"));
    });
  });

  [modalSet, modalCard].forEach((backdrop) => {
    backdrop?.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeModal("modal-vocab-set");
      closeModal("modal-flashcard");
    }
  });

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

      // Default select first active set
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
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <h1 class="text-h2" style="color:#ffffff;">
            Quản lý Bộ từ vựng &amp; Thẻ Flashcard
          </h1>
          <p>
            Xây dựng và quản lý các bộ từ vựng chuẩn CEFR (A1–C2) kèm phiên âm IPA, nghĩa và ví dụ minh họa cho sinh viên ôn tập mỗi ngày.
          </p>
        </div>
        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button type="button" class="btn btn-accent" id="btn-open-new-set">
            + Tạo bộ từ mới
          </button>
          <button type="button" class="btn btn-secondary" id="btn-open-new-card-hero">
            + Thêm thẻ Flashcard
          </button>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Thống kê học liệu từ vựng">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Bộ từ vựng</div>
            <div class="kpi-value" style="color:var(--color-primary);">${activeSets.length} bộ</div>
            <div class="kpi-meta">${publishedSets.length} xuất bản · ${draftSets.length} nháp · ${archivedSets.length} lưu trữ</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>
          </span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Thẻ Flashcard hoạt động</div>
            <div class="kpi-value" style="color:var(--color-success);">${activeCards.length} thẻ</div>
            <div class="kpi-meta">Đủ phiên âm IPA, nghĩa &amp; câu ví dụ</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="17" y2="9"/><line x1="7" y1="13" x2="13" y2="13"/></svg>
          </span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Chủ đề đào tạo</div>
            <div class="kpi-value" style="color:var(--color-info);">${activeTopics.length} chủ đề</div>
            <div class="kpi-meta">Phân nhóm theo chủ đề giảng dạy</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
          </span>
        </article>

        <article class="kpi-card" style="border-color:var(--color-accent);background:var(--color-accent-soft);">
          <div>
            <div class="kpi-label" style="color:var(--color-accent-hover);">Bộ đang chọn</div>
            <div class="kpi-value" style="color:var(--color-accent-hover);" id="kpi-selected-count">
              ${selectedSet ? `${getActiveCardCount(selectedSet.id)} thẻ` : "0 thẻ"}
            </div>
            <div class="kpi-meta" id="kpi-selected-title" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:190px;">
              ${selectedSet ? escapeHtml(selectedSet.title) : "Chưa chọn bộ từ"}
            </div>
          </div>
          <span class="kpi-icon amber" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          </span>
        </article>
      </section>

      <!-- 2-Column Layout: Left Vocab Sets + Right Flashcards -->
      <div class="bento-grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);align-items:start;">
        <!-- LEFT COLUMN: Vocab Sets -->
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
              <select
                id="vm-topic-filter"
                class="form-select"
                aria-label="Lọc theo chủ đề"
                style="min-height:36px;padding:6px 12px;flex:1;min-width:160px;font-size:13px;"
              >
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
                  (lv) => `
                  <button type="button" class="chip ${state.filterLevel === lv ? "active" : ""}" data-level="${lv}">
                    ${lv === "ALL" ? "Tất cả cấp độ" : lv}
                  </button>`
                )
                .join("")}
            </div>
          </div>

          <div id="vocab-sets-container"></div>
        </section>

        <!-- RIGHT COLUMN: Flashcards of Selected Set -->
        <section class="card" aria-label="Danh sách thẻ Flashcard">
          <div id="flashcards-panel-root"></div>
        </section>
      </div>
    `;

    bindPageEvents();
    renderSetsList();
    renderCardsPanel();
  }

  function bindPageEvents() {
    document.getElementById("btn-open-new-set")?.addEventListener("click", () => openSetModal(null));
    document.getElementById("btn-add-set-inline")?.addEventListener("click", () => openSetModal(null));
    document
      .getElementById("btn-open-new-card-hero")
      ?.addEventListener("click", () => openCardModal(null));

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
      if (state.filterTopicId !== "ALL" && String(set.topicId) !== String(state.filterTopicId)) {
        return false;
      }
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
      renderEmpty(
        container,
        `Không tìm thấy bộ từ vựng nào phù hợp với bộ lọc.
         <div style="margin-top:12px;">
           <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-set-filters">Xóa bộ lọc</button>
         </div>`
      );
      document.getElementById("btn-reset-set-filters")?.addEventListener("click", () => {
        state.filterTopicId = "ALL";
        state.filterLevel = "ALL";
        state.searchQuery = "";
        const gSearch = document.getElementById("lf-global-search");
        if (gSearch) gSearch.value = "";
        renderPage();
      });
      return;
    }

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${filtered
          .map((set) => {
            const isSelected = String(set.id) === String(state.selectedSetId);
            const isArchived = set.status === "archived";
            const actualCount = getActiveCardCount(set.id);
            const statusBadge =
              set.status === "published"
                ? `<span class="badge badge-success">Xuất bản</span>`
                : set.status === "draft"
                ? `<span class="badge badge-amber">Bản nháp</span>`
                : `<span class="badge badge-danger">Đã lưu trữ</span>`;

            return `
              <article
                data-select-set="${set.id}"
                style="padding:14px 16px;border-radius:var(--radius-md);cursor:pointer;transition:all var(--transition);background:${
                  isSelected ? "var(--color-primary-bg)" : "var(--color-surface-subtle)"
                };border:${
                  isSelected ? "2px solid var(--color-primary)" : "1px solid var(--color-border)"
                };${isArchived ? "opacity:0.7;" : ""}"
              >
                <div class="flex items-center justify-between gap-2" style="margin-bottom:6px;">
                  <strong style="font-size:14.5px;color:var(--color-ink);">
                    ${escapeHtml(set.title)}
                  </strong>
                  <span class="badge badge-teal">${escapeHtml(set.level || "B1")}</span>
                </div>

                <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;margin-bottom:10px;">
                  <span style="font-size:12.5px;color:var(--color-text-muted);">
                    Chủ đề: <strong>${escapeHtml(getTopicName(set.topicId))}</strong> ·
                    <strong>${actualCount}</strong> thẻ từ vựng
                  </span>
                  ${statusBadge}
                </div>

                <div class="flex gap-2" style="flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-set="${set.id}" style="min-height:32px;padding:0 10px;font-size:12px;">
                    Sửa bộ
                  </button>
                  ${
                    isArchived
                      ? `<button type="button" class="btn btn-primary btn-sm" data-restore-set="${set.id}" style="min-height:32px;padding:0 10px;font-size:12px;">
                           Khôi phục
                         </button>`
                      : `<button type="button" class="btn btn-danger-soft btn-sm" data-archive-set="${set.id}" style="min-height:32px;padding:0 10px;font-size:12px;">
                           Lưu trữ
                         </button>`
                  }
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    // Select set
    container.querySelectorAll("[data-select-set]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        state.selectedSetId = el.getAttribute("data-select-set");
        updateSelectedKpi();
        renderSetsList();
        renderCardsPanel();
      });
    });

    // Edit set
    container.querySelectorAll("[data-edit-set]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-edit-set");
        const found = state.vocabSets.find((s) => String(s.id) === String(id));
        if (found) openSetModal(found);
      });
    });

    // Archive set
    container.querySelectorAll("[data-archive-set]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-archive-set");
        await handleArchiveSet(id);
      });
    });

    // Restore set
    container.querySelectorAll("[data-restore-set]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-restore-set");
        await handleRestoreSet(id);
      });
    });
  }

  function updateSelectedKpi() {
    const selectedSet = state.vocabSets.find((s) => String(s.id) === String(state.selectedSetId));
    const countEl = document.getElementById("kpi-selected-count");
    const titleEl = document.getElementById("kpi-selected-title");
    if (countEl) countEl.textContent = selectedSet ? `${getActiveCardCount(selectedSet.id)} thẻ` : "0 thẻ";
    if (titleEl) titleEl.textContent = selectedSet ? selectedSet.title : "Chưa chọn bộ từ";
  }

  function renderCardsPanel() {
    const panel = document.getElementById("flashcards-panel-root");
    if (!panel) return;

    const selectedSet = state.vocabSets.find((s) => String(s.id) === String(state.selectedSetId));
    if (!selectedSet) {
      renderEmpty(panel, "Hãy chọn một bộ từ vựng ở cột bên trái hoặc tạo bộ từ mới để quản lý thẻ Flashcard.");
      return;
    }

    const activeCount = getActiveCardCount(selectedSet.id);
    const allSetCards = state.flashcards.filter((c) => String(c.setId) === String(selectedSet.id));
    const query = (state.cardSearchQuery || state.searchQuery).trim().toLowerCase();

    const visibleCards = allSetCards.filter((card) => {
      if (!state.showArchivedCards && card.status === "archived") return false;
      if (query) {
        const hay = `${card.word} ${card.ipa} ${card.meaning} ${card.example} ${card.partOfSpeech}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    panel.innerHTML = `
      <div class="card-header" style="flex-wrap:wrap;">
        <div>
          <div class="flex items-center gap-2" style="flex-wrap:wrap;margin-bottom:4px;">
            <h2 class="card-title">Thẻ Flashcard: ${escapeHtml(selectedSet.title)}</h2>
            <span class="badge badge-teal">${escapeHtml(selectedSet.level)}</span>
            <span class="badge badge-info">${activeCount} thẻ hoạt động</span>
          </div>
          <p class="text-caption">Chủ đề: ${escapeHtml(getTopicName(selectedSet.topicId))} · Nghe phát âm mẫu &amp; quản lý thẻ từ vựng</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" id="btn-add-card-inline">+ Thêm thẻ</button>
      </div>

      <div class="filter-bar">
        <input
          type="search"
          id="vm-card-search"
          class="form-control"
          value="${escapeAttr(state.cardSearchQuery)}"
          placeholder="Tìm từ tiếng Anh, IPA, nghĩa..."
          aria-label="Tìm thẻ flashcard trong bộ"
          style="min-height:36px;padding:6px 12px;flex:1;min-width:180px;font-size:13px;"
        />
        <label class="flex items-center gap-2" style="font-size:12.5px;color:var(--color-text-secondary);cursor:pointer;">
          <input type="checkbox" id="vm-show-archived-cards" ${state.showArchivedCards ? "checked" : ""} />
          <span>Hiện thẻ đã lưu trữ</span>
        </label>
      </div>

      <div id="flashcards-list-container"></div>
    `;

    document.getElementById("btn-add-card-inline")?.addEventListener("click", () => openCardModal(null));
    document.getElementById("vm-card-search")?.addEventListener("input", (e) => {
      state.cardSearchQuery = e.target.value;
      renderFlashcardItems(visibleCards);
      // Re-filter live without losing input focus
      const q = e.target.value.trim().toLowerCase();
      const nextList = allSetCards.filter((card) => {
        if (!state.showArchivedCards && card.status === "archived") return false;
        if (!q) return true;
        return `${card.word} ${card.ipa} ${card.meaning} ${card.example} ${card.partOfSpeech}`
          .toLowerCase()
          .includes(q);
      });
      renderFlashcardItems(nextList);
    });

    document.getElementById("vm-show-archived-cards")?.addEventListener("change", (e) => {
      state.showArchivedCards = e.target.checked;
      renderCardsPanel();
    });

    renderFlashcardItems(visibleCards);
  }

  function renderFlashcardItems(cards) {
    const listEl = document.getElementById("flashcards-list-container");
    if (!listEl) return;

    if (cards.length === 0) {
      renderEmpty(
        listEl,
        `Chưa có thẻ Flashcard nào khớp điều kiện trong bộ này.
         <div style="margin-top:12px;">
           <button type="button" class="btn btn-primary btn-sm" id="btn-empty-add-card">+ Thêm thẻ Flashcard đầu tiên</button>
         </div>`
      );
      document.getElementById("btn-empty-add-card")?.addEventListener("click", () => openCardModal(null));
      return;
    }

    listEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        ${cards
          .map((card) => {
            const isArchived = card.status === "archived";
            return `
              <article
                style="padding:16px;border-radius:var(--radius-md);background:var(--color-surface-subtle);border:1px solid var(--color-border);${
                  isArchived ? "opacity:0.65;" : ""
                }"
              >
                <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;margin-bottom:8px;">
                  <div class="flex items-center gap-2" style="flex-wrap:wrap;">
                    <strong style="font-size:17px;color:var(--color-primary);">${escapeHtml(card.word)}</strong>
                    <span class="ipa-text" style="font-size:13.5px;color:var(--color-text-muted);font-family:monospace;">
                      ${escapeHtml(card.ipa || "")}
                    </span>
                    <span class="badge badge-info">${escapeHtml(card.partOfSpeech || "noun")}</span>
                    ${
                      isArchived
                        ? `<span class="badge badge-danger">Đã lưu trữ</span>`
                        : `<span class="badge badge-success">Hoạt động</span>`
                    }
                  </div>
                  <button
                    type="button"
                    class="btn btn-secondary btn-sm"
                    data-speak-word="${escapeAttr(card.word)}"
                    title="Nghe phát âm mẫu"
                    style="min-height:32px;padding:0 10px;font-size:12px;"
                  >
                    🔊 Nghe
                  </button>
                </div>

                <div style="font-size:14px;font-weight:700;color:var(--color-ink);margin-bottom:4px;">
                  Nghĩa: ${escapeHtml(card.meaning)}
                </div>
                <p style="font-size:13px;color:var(--color-text-secondary);margin-bottom:12px;font-style:italic;">
                  “${escapeHtml(card.example)}”
                </p>

                <div class="flex gap-2" style="flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary btn-sm" data-edit-card="${card.id}" style="min-height:32px;padding:0 10px;font-size:12px;">
                    Sửa thẻ
                  </button>
                  ${
                    isArchived
                      ? `<button type="button" class="btn btn-primary btn-sm" data-restore-card="${card.id}" style="min-height:32px;padding:0 10px;font-size:12px;">
                           Khôi phục thẻ
                         </button>`
                      : `<button type="button" class="btn btn-danger-soft btn-sm" data-archive-card="${card.id}" style="min-height:32px;padding:0 10px;font-size:12px;">
                           Xóa thẻ
                         </button>`
                  }
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    // Speak pronunciation via Web Speech API
    listEl.querySelectorAll("[data-speak-word]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const word = btn.getAttribute("data-speak-word");
        if (word) speakEnglish(word);
      });
    });

    // Edit card
    listEl.querySelectorAll("[data-edit-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-edit-card");
        const found = state.flashcards.find((c) => String(c.id) === String(id));
        if (found) openCardModal(found);
      });
    });

    // Archive card
    listEl.querySelectorAll("[data-archive-card]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await handleArchiveCard(btn.getAttribute("data-archive-card"));
      });
    });

    // Restore card
    listEl.querySelectorAll("[data-restore-card]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await handleRestoreCard(btn.getAttribute("data-restore-card"));
      });
    });
  }

  // ==================== VOCAB SET CRUD ====================
  function openSetModal(setObj) {
    clearFormErrors(formSet);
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
      document.getElementById("set-status").value =
        setObj.status === "draft" ? "draft" : "published";
    } else {
      document.getElementById("modal-set-title").textContent = "Tạo bộ từ vựng mới";
      formSet.reset();
      document.getElementById("set-id").value = "";
      document.getElementById("set-level").value = "B1";
      document.getElementById("set-status").value = "published";
    }

    openModal("modal-vocab-set");
    document.getElementById("set-title")?.focus();
  }

  formSet?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormErrors(formSet);

    const id = document.getElementById("set-id").value.trim();
    const title = document.getElementById("set-title").value.trim();
    const topicId = Number(document.getElementById("set-topic").value);
    const level = document.getElementById("set-level").value;
    const status = document.getElementById("set-status").value;

    let valid = true;
    if (!title || title.length < 3) {
      setFieldError("set-title", "err-set-title", "Tên bộ từ vựng phải có tối thiểu 3 ký tự.");
      valid = false;
    }
    if (!topicId) {
      setFieldError("set-topic", "err-set-topic", "Vui lòng chọn chủ đề.");
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById("btn-save-set");
    btn.disabled = true;
    btn.textContent = "Đang lưu...";

    try {
      if (id) {
        const updated = await api.update("vocabSets", id, { title, topicId, level, status });
        const idx = state.vocabSets.findIndex((s) => String(s.id) === String(id));
        if (idx !== -1 && updated) state.vocabSets[idx] = updated;
        showToast("Đã cập nhật bộ từ vựng!", "success");
      } else {
        const created = await api.create("vocabSets", {
          topicId,
          title,
          level,
          cardCount: 0,
          status,
        });
        state.vocabSets.push(created);
        state.selectedSetId = created.id;
        showToast("Đã tạo bộ từ vựng mới!", "success");
      }
      closeModal("modal-vocab-set");
      renderPage();
    } catch {
      showToast("Không thể lưu bộ từ vựng. Vui lòng thử lại.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Lưu bộ từ vựng";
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

  // ==================== FLASHCARD CRUD + AUTO cardCount SYNC ====================
  function openCardModal(cardObj) {
    clearFormErrors(formCard);
    const setSelect = document.getElementById("card-set-id");
    const availableSets = state.vocabSets.filter((s) => s.status !== "archived");
    if (availableSets.length === 0) {
      showToast("Vui lòng tạo ít nhất 1 bộ từ vựng trước khi thêm thẻ.", "error");
      return;
    }

    setSelect.innerHTML = availableSets
      .map((s) => `<option value="${s.id}">${escapeHtml(s.title)} (${escapeHtml(s.level)})</option>`)
      .join("");

    const ipaInput = document.getElementById("card-ipa");
    const ipaHint = document.getElementById("card-ipa-hint");

    if (cardObj) {
      document.getElementById("modal-card-title").textContent = "Chỉnh sửa thẻ Flashcard";
      document.getElementById("card-id").value = cardObj.id;
      setSelect.value = String(cardObj.setId);
      document.getElementById("card-word").value = cardObj.word || "";
      ipaInput.value = cardObj.ipa || "";
      ipaInput.dataset.autoFilled = "false";
      document.getElementById("card-pos").value = cardObj.partOfSpeech || "noun";
      document.getElementById("card-meaning").value = cardObj.meaning || "";
      document.getElementById("card-example").value = cardObj.example || "";
      if (ipaHint) {
        ipaHint.textContent = "Nhấn ✨ Tự phiên âm nếu bạn muốn tra lại phiên âm chuẩn.";
        ipaHint.style.color = "var(--color-text-muted)";
      }
    } else {
      document.getElementById("modal-card-title").textContent = "Thêm thẻ Flashcard mới";
      formCard.reset();
      document.getElementById("card-id").value = "";
      if (state.selectedSetId && availableSets.some((s) => String(s.id) === String(state.selectedSetId))) {
        setSelect.value = String(state.selectedSetId);
      }
      document.getElementById("card-pos").value = "noun";
      ipaInput.dataset.autoFilled = "true";
      if (ipaHint) {
        ipaHint.textContent = "Tự động tra phiên âm IPA khi bạn nhập từ tiếng Anh.";
        ipaHint.style.color = "var(--color-text-muted)";
      }
    }

    openModal("modal-flashcard");
    document.getElementById("card-word")?.focus();
  }

  // ==================== AUTO IPA PHONETIC LOOKUP ====================
  const COMMON_IPA_MAP = {
    collaborate: "/kəˈlæb.ə.reɪt/",
    deadline: "/ˈded.laɪn/",
    sibling: "/ˈsɪb.lɪŋ/",
    family: "/ˈfæm.ə.li/",
    passport: "/ˈpɑːs.pɔːt/",
    airport: "/ˈeə.pɔːt/",
    interview: "/ˈɪn.tə.vjuː/",
    schedule: "/ˈʃedʒ.uːl/",
    presentation: "/ˌprez.ənˈteɪ.ʃən/",
    communication: "/kəˌmjuː.nɪˈkeɪ.ʃən/",
    environment: "/ɪnˈvaɪ.rən.mənt/",
    technology: "/tekˈnɒl.ə.dʒi/",
    health: "/helθ/",
    education: "/ˌedʒ.ʊˈkeɪ.ʃən/",
    university: "/ˌjuː.nɪˈvɜː.sə.ti/",
    vocabulary: "/vəˈkæb.jə.lər.i/",
    pronunciation: "/prəˌnʌn.siˈeɪ.ʃən/",
    grammar: "/ˈɡræm.ər/",
    listening: "/ˈlɪs.ən.ɪŋ/",
    speaking: "/ˈspiː.kɪŋ/",
    reading: "/ˈriː.dɪŋ/",
    writing: "/ˈraɪ.tɪŋ/",
  };

  function generateOfflineIpa(word) {
    const clean = word.toLowerCase().replace(/[^a-z'-]/g, "");
    if (!clean) return "";
    if (COMMON_IPA_MAP[clean]) return COMMON_IPA_MAP[clean].replace(/^\/|\/$/g, "");

    let s = clean
      .replace(/tion$/g, "ʃən")
      .replace(/sion$/g, "ʒən")
      .replace(/ious$/g, "iəs")
      .replace(/ous$/g, "əs")
      .replace(/ment$/g, "mənt")
      .replace(/ness$/g, "nəs")
      .replace(/able$/g, "əbl")
      .replace(/ible$/g, "əbl")
      .replace(/ing$/g, "ɪŋ")
      .replace(/igh/g, "aɪ")
      .replace(/ough/g, "oʊ")
      .replace(/tch/g, "tʃ")
      .replace(/ch/g, "tʃ")
      .replace(/sh/g, "ʃ")
      .replace(/th/g, "θ")
      .replace(/ph/g, "f")
      .replace(/ng/g, "ŋ")
      .replace(/qu/g, "kw")
      .replace(/ck/g, "k")
      .replace(/ee|ea/g, "iː")
      .replace(/oo/g, "uː")
      .replace(/ai|ay/g, "eɪ")
      .replace(/oi|oy/g, "ɔɪ")
      .replace(/ou|ow/g, "aʊ")
      .replace(/au|aw/g, "ɔː")
      .replace(/ar/g, "ɑːr")
      .replace(/or/g, "ɔːr")
      .replace(/er|ir|ur/g, "ɜːr")
      .replace(/c(?=[eiy])/g, "s")
      .replace(/c/g, "k")
      .replace(/x/g, "ks")
      .replace(/j/g, "dʒ")
      .replace(/y$/g, "i")
      .replace(/e$/g, "");
    return s || clean;
  }

  async function fetchSingleWordIpa(token) {
    const clean = token.toLowerCase().replace(/[^a-z'-]/g, "");
    if (!clean) return null;
    if (COMMON_IPA_MAP[clean]) {
      return { ipa: COMMON_IPA_MAP[clean].replace(/^\/|\/$/g, ""), pos: null, source: "dict" };
    }
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`,
        { signal: controller.signal }
      );
      clearTimeout(timeoutId);
      if (!res.ok) return null;
      const data = await res.json();
      const entry = Array.isArray(data) ? data[0] : null;
      if (!entry) return null;

      let rawIpa = entry.phonetic || "";
      if (!rawIpa && Array.isArray(entry.phonetics)) {
        const found = entry.phonetics.find((p) => p && typeof p.text === "string" && p.text.trim());
        if (found) rawIpa = found.text.trim();
      }
      const pos = entry.meanings?.[0]?.partOfSpeech || null;
      if (rawIpa) {
        return { ipa: rawIpa.replace(/^\/|\/$/g, "").trim(), pos, source: "api" };
      }
      return null;
    } catch {
      return null;
    }
  }

  let ipaLookupTimer = null;
  let ipaLookupSeq = 0;

  async function triggerAutoIpa(force = false) {
    const wordEl = document.getElementById("card-word");
    const ipaEl = document.getElementById("card-ipa");
    const posEl = document.getElementById("card-pos");
    const hintEl = document.getElementById("card-ipa-hint");
    const btnAuto = document.getElementById("btn-auto-ipa");
    if (!wordEl || !ipaEl) return;

    const rawWord = wordEl.value.trim();
    if (!rawWord) {
      if (force) showToast("Vui lòng nhập từ tiếng Anh trước khi tự phiên âm.", "error");
      return;
    }

    if (!force && ipaEl.value.trim() && ipaEl.dataset.autoFilled !== "true") {
      return;
    }

    const seq = ++ipaLookupSeq;
    if (hintEl) {
      hintEl.textContent = "Đang tra phiên âm IPA...";
      hintEl.style.color = "var(--color-info)";
    }
    if (btnAuto) btnAuto.disabled = true;

    const tokens = rawWord.split(/\s+/).filter(Boolean).slice(0, 6);
    const parts = [];
    let detectedPos = null;
    let usedApi = false;

    for (const tk of tokens) {
      const result = await fetchSingleWordIpa(tk);
      if (seq !== ipaLookupSeq) return; // outdated request
      if (result && result.ipa) {
        parts.push(result.ipa);
        if (!detectedPos && result.pos) detectedPos = result.pos;
        if (result.source === "api" || result.source === "dict") usedApi = true;
      } else {
        const fallback = generateOfflineIpa(tk);
        if (fallback) parts.push(fallback);
      }
    }

    if (btnAuto) btnAuto.disabled = false;
    if (seq !== ipaLookupSeq) return;

    if (parts.length > 0) {
      ipaEl.value = `/${parts.join(" ")}/`;
      ipaEl.dataset.autoFilled = "true";
      ipaEl.classList.remove("is-invalid");
      document.getElementById("err-card-ipa")?.classList.add("hidden");

      if (posEl && !document.getElementById("card-id").value) {
        if (tokens.length > 1) {
          posEl.value = "phrase";
        } else if (detectedPos && ["noun", "verb", "adjective", "adverb"].includes(detectedPos)) {
          posEl.value = detectedPos;
        }
      }

      if (hintEl) {
        hintEl.textContent = usedApi
          ? "✓ Đã điền phiên âm IPA chuẩn từ điển (bạn có thể chỉnh sửa thêm nếu muốn)."
          : "✓ Đã gợi ý phiên âm gần đúng (có thể chỉnh nhanh bằng các ký tự bên dưới).";
        hintEl.style.color = "var(--color-success)";
      }
    }
  }

  document.getElementById("card-word")?.addEventListener("input", () => {
    clearTimeout(ipaLookupTimer);
    ipaLookupTimer = setTimeout(() => triggerAutoIpa(false), 650);
  });

  document.getElementById("card-word")?.addEventListener("blur", () => {
    clearTimeout(ipaLookupTimer);
    triggerAutoIpa(false);
  });

  document.getElementById("card-ipa")?.addEventListener("input", (e) => {
    e.currentTarget.dataset.autoFilled = e.currentTarget.value.trim() ? "false" : "true";
  });

  document.getElementById("btn-auto-ipa")?.addEventListener("click", () => {
    triggerAutoIpa(true);
  });

  document.querySelectorAll("#ipa-symbol-bar [data-ipa-char]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const ipaEl = document.getElementById("card-ipa");
      const ch = btn.getAttribute("data-ipa-char") || "";
      if (!ipaEl || !ch) return;
      const start = ipaEl.selectionStart ?? ipaEl.value.length;
      const end = ipaEl.selectionEnd ?? ipaEl.value.length;
      ipaEl.value = ipaEl.value.slice(0, start) + ch + ipaEl.value.slice(end);
      ipaEl.dataset.autoFilled = "false";
      ipaEl.focus();
      ipaEl.setSelectionRange(start + ch.length, start + ch.length);
    });
  });

  async function syncSetCardCount(setId) {
    const newCount = getActiveCardCount(setId);
    const updated = await api.update("vocabSets", setId, { cardCount: newCount });
    const idx = state.vocabSets.findIndex((s) => String(s.id) === String(setId));
    if (idx !== -1 && updated) {
      state.vocabSets[idx] = updated;
    }
  }

  formCard?.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormErrors(formCard);

    const id = document.getElementById("card-id").value.trim();
    const setId = Number(document.getElementById("card-set-id").value);
    const word = document.getElementById("card-word").value.trim();
    const ipa = document.getElementById("card-ipa").value.trim();
    const partOfSpeech = document.getElementById("card-pos").value;
    const meaning = document.getElementById("card-meaning").value.trim();
    const example = document.getElementById("card-example").value.trim();

    let valid = true;
    if (!setId) {
      setFieldError("card-set-id", "err-card-set-id", "Vui lòng chọn bộ từ vựng.");
      valid = false;
    }
    if (!word) {
      setFieldError("card-word", "err-card-word", "Vui lòng nhập từ tiếng Anh.");
      valid = false;
    }
    if (!ipa) {
      setFieldError("card-ipa", "err-card-ipa", "Vui lòng nhập phiên âm IPA (VD: /ˈsɪb.lɪŋ/).");
      valid = false;
    }
    if (!meaning) {
      setFieldError("card-meaning", "err-card-meaning", "Vui lòng nhập nghĩa tiếng Việt.");
      valid = false;
    }
    if (!example) {
      setFieldError("card-example", "err-card-example", "Vui lòng nhập câu ví dụ theo ngữ cảnh.");
      valid = false;
    }
    if (!valid) return;

    const btn = document.getElementById("btn-save-card");
    btn.disabled = true;
    btn.textContent = "Đang lưu...";

    try {
      if (id) {
        const oldCard = state.flashcards.find((c) => String(c.id) === String(id));
        const prevSetId = oldCard ? oldCard.setId : setId;
        const updated = await api.update("flashcards", id, {
          setId,
          word,
          ipa,
          partOfSpeech,
          meaning,
          example,
        });
        const idx = state.flashcards.findIndex((c) => String(c.id) === String(id));
        if (idx !== -1 && updated) state.flashcards[idx] = updated;
        await syncSetCardCount(setId);
        if (String(prevSetId) !== String(setId)) {
          await syncSetCardCount(prevSetId);
        }
        showToast("Đã cập nhật thẻ Flashcard!", "success");
      } else {
        const created = await api.create("flashcards", {
          setId,
          word,
          meaning,
          ipa,
          partOfSpeech,
          example,
          remembered: false,
          status: "active",
        });
        state.flashcards.push(created);
        state.selectedSetId = setId;
        await syncSetCardCount(setId);
        showToast("Đã thêm thẻ từ vựng mới!", "success");
      }
      closeModal("modal-flashcard");
      renderPage();
    } catch {
      showToast("Không thể lưu thẻ Flashcard. Vui lòng thử lại.", "error");
    } finally {
      btn.disabled = false;
      btn.textContent = "Lưu thẻ Flashcard";
    }
  });

  async function handleArchiveCard(id) {
    const card = state.flashcards.find((c) => String(c.id) === String(id));
    const label = card ? `"${card.word}"` : "này";
    const ok = window.confirm(
      `Bạn có chắc muốn xóa thẻ từ vựng ${label} khỏi danh sách?\n(Thẻ sẽ được chuyển vào mục lưu trữ và vẫn có thể khôi phục lại khi cần.)`
    );
    if (!ok) return;

    try {
      const updated = await api.archive("flashcards", id);
      const idx = state.flashcards.findIndex((c) => String(c.id) === String(id));
      if (idx !== -1 && updated) state.flashcards[idx] = updated;
      if (card) await syncSetCardCount(card.setId);
      showToast("Đã xóa thẻ từ vựng (có thể khôi phục trong mục lưu trữ).", "success");
      renderPage();
    } catch {
      showToast("Không thể xóa thẻ từ vựng.", "error");
    }
  }

  async function handleRestoreCard(id) {
    try {
      const card = state.flashcards.find((c) => String(c.id) === String(id));
      const updated = await api.update("flashcards", id, { status: "active" });
      const idx = state.flashcards.findIndex((c) => String(c.id) === String(id));
      if (idx !== -1 && updated) state.flashcards[idx] = updated;
      if (card) await syncSetCardCount(card.setId);
      showToast("Đã khôi phục thẻ từ vựng!", "success");
      renderPage();
    } catch {
      showToast("Không thể khôi phục thẻ từ vựng.", "error");
    }
  }

  // ==================== HELPERS ====================
  function openModal(id) {
    document.getElementById(id)?.classList.add("is-open");
  }

  function closeModal(id) {
    document.getElementById(id)?.classList.remove("is-open");
  }

  function setFieldError(inputId, errId, msg) {
    document.getElementById(inputId)?.classList.add("is-invalid");
    const errEl = document.getElementById(errId);
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.remove("hidden");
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

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, "&#39;");
}
