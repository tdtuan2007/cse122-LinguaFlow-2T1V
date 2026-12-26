/* ==========================================================================
   LinguaFlow — Student Flashcard 3D Module (js/modules/student-flashcard.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-06 (Điểm nhấn 1: Flashcard IPA)
   ========================================================================== */

import { api } from "../api.js";
import {
  requireRole,
  setCurrentUser,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["student", "admin"]);

if (sessionUser) {
  const SETTINGS_KEY = "linguaflow_settings";

  const STUDY_TIPS = {
    noun: "Danh từ: hãy đặt cụm danh từ với tính từ hoặc động từ quen thuộc (collocation) để nhớ lâu.",
    verb: "Động từ: luyện đọc kèm thì quá khứ/hiện tại hoàn thành và ghép trực tiếp với tân ngữ trong ví dụ.",
    adjective: "Tính từ: liên hệ với 1 từ đồng nghĩa và 1 từ trái nghĩa để mở rộng mạng lưới từ vựng.",
    adverb: "Trạng từ: chú ý vị trí đứng trước động từ thường hoặc sau động từ to-be.",
  };

  const state = {
    user: sessionUser,
    topics: [],
    vocabSets: [],
    allCards: [],
    selectedSetId: "ALL",
    filterStatus: "ALL", // ALL | review | remembered
    searchQuery: "",
    currentIndex: 0,
    isFlipped: false,
    isSaving: false,
  };

  renderAppShell({
    role: "student",
    activePage: "student-flashcard",
    pageTitle: "Luyện Flashcard 2 mặt IPA",
    pageSubtitle: "Chạm thẻ để lật 3D · Nghe phát âm IPA · Đánh dấu Ghi nhớ hoặc Cần ôn",
    searchPlaceholder: "Tìm từ tiếng Anh, nghĩa tiếng Việt, ví dụ...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      state.currentIndex = 0;
      state.isFlipped = false;
      renderWorkspace();
    },
  });

  const root = document.getElementById("student-flashcard-root");

  function escapeHtml(value = "") {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getDefaultSpeechRate() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      const rate = Number(parsed?.audioSpeed);
      if (Number.isFinite(rate) && rate >= 0.5 && rate <= 2.0) {
        return rate;
      }
    } catch {
      // Ignore malformed settings JSON and fall back to default 1.0x
    }
    return 1.0;
  }

  let activeUtterance = null;
  let speakTimer = null;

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

  function speakEnglish(text, rate = getDefaultSpeechRate()) {
    if (!("speechSynthesis" in window)) {
      showToast("Trình duyệt không hỗ trợ phát âm Web Speech API.", "error");
      return;
    }
    const displayRate = Number.isFinite(Number(rate)) ? Number(rate) : 1.0;
    // Windows SAPI5 / Chromium compresses slow rates (0.75 barely differs on short words),
    // so apply a noticeably slower engine rate for <= 0.8x while keeping UI/toast synced.
    const engineRate = displayRate <= 0.8 ? Math.max(0.45, Number((displayRate * 0.65).toFixed(2))) : displayRate;

    if (speakTimer) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    window.speechSynthesis.cancel();

    const voice = pickEnglishVoice();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice?.lang || "en-US";
    if (voice) utterance.voice = voice;
    utterance.rate = engineRate;
    activeUtterance = utterance;

    speakTimer = setTimeout(() => {
      speakTimer = null;
      window.speechSynthesis.speak(utterance);
    }, 40);

    showToast(`Đang đọc (${displayRate}x): "${text}"`, "success");
  }

  function getSetInfo(setId) {
    return state.vocabSets.find((s) => String(s.id) === String(setId)) || null;
  }

  function getFilteredCards() {
    return state.allCards.filter((card) => {
      if (card.status === "archived") return false;
      if (state.selectedSetId !== "ALL" && String(card.setId) !== String(state.selectedSetId)) {
        return false;
      }
      if (state.filterStatus === "remembered" && !card.remembered) return false;
      if (state.filterStatus === "review" && card.remembered) return false;
      if (state.searchQuery) {
        const hay = `${card.word} ${card.meaning} ${card.ipa || ""} ${card.example || ""}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });
  }

  function shuffleDeck() {
    for (let i = state.allCards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.allCards[i], state.allCards[j]] = [state.allCards[j], state.allCards[i]];
    }
    state.currentIndex = 0;
    state.isFlipped = false;
    showToast("Đã trộn ngẫu nhiên thứ tự thẻ!", "success");
    renderWorkspace();
  }

  async function markCardStatus(remembered) {
    const cards = getFilteredCards();
    if (cards.length === 0 || state.isSaving) return;
    const card = cards[state.currentIndex];
    if (!card) return;

    const prevRemembered = Boolean(card.remembered);
    state.isSaving = true;

    try {
      const updated = await api.update("flashcards", card.id, { remembered });
      const idxInAll = state.allCards.findIndex((c) => String(c.id) === String(card.id));
      if (idxInAll !== -1) {
        state.allCards[idxInAll] = {
          ...state.allCards[idxInAll],
          ...(updated || {}),
          remembered,
        };
      }

      // Sync user's learnedCount in db/LocalStorage when flipping false -> true
      if (!prevRemembered && remembered) {
        const nextCount = (Number(state.user.learnedCount) || 0) + 1;
        const updatedUser = await api.update("users", state.user.id, { learnedCount: nextCount });
        state.user = { ...state.user, ...(updatedUser || {}), learnedCount: nextCount };
        setCurrentUser(state.user);
      }

      showToast(
        remembered
          ? `Đã đánh dấu "${card.word}" là Đã ghi nhớ!`
          : `Đã đưa "${card.word}" vào danh sách Cần ôn lại.`,
        "success"
      );

      // Advance smoothly to next card in filtered deck
      const nextCards = getFilteredCards();
      if (nextCards.length === 0) {
        state.currentIndex = 0;
      } else if (state.filterStatus !== "ALL") {
        // Current card may leave the filtered subset
        state.currentIndex = Math.min(state.currentIndex, nextCards.length - 1);
      } else if (state.currentIndex < nextCards.length - 1) {
        state.currentIndex += 1;
      }
      state.isFlipped = false;
    } catch (err) {
      console.error("Failed to update flashcard status:", err);
      showToast("Không thể lưu trạng thái thẻ. Vui lòng thử lại.", "error");
    } finally {
      state.isSaving = false;
      renderWorkspace();
    }
  }

  function flipCurrentCard() {
    const el = document.getElementById("sf-flashcard-3d");
    if (!el) return;
    state.isFlipped = !state.isFlipped;
    el.classList.toggle("is-flipped", state.isFlipped);
    el.setAttribute("aria-pressed", String(state.isFlipped));
    const flipBtn = document.getElementById("sf-btn-flip");
    if (flipBtn) {
      flipBtn.textContent = state.isFlipped ? "Quay về mặt trước (Space)" : "Lật mặt sau (Space)";
    }
  }

  function renderWorkspace() {
    const activeAll = state.allCards.filter((c) => c.status !== "archived");
    const scopedBySet =
      state.selectedSetId === "ALL"
        ? activeAll
        : activeAll.filter((c) => String(c.setId) === String(state.selectedSetId));

    const totalRemembered = scopedBySet.filter((c) => Boolean(c.remembered)).length;
    const totalReview = scopedBySet.length - totalRemembered;
    const progressPct =
      scopedBySet.length > 0 ? Math.round((totalRemembered / scopedBySet.length) * 100) : 0;

    const filtered = getFilteredCards();
    if (state.currentIndex >= filtered.length) {
      state.currentIndex = Math.max(0, filtered.length - 1);
    }

    const activeSetObj = state.selectedSetId !== "ALL" ? getSetInfo(state.selectedSetId) : null;
    const headingTitle = activeSetObj
      ? `Bộ từ vựng: ${activeSetObj.title} (${activeSetObj.level})`
      : "Tất cả bộ từ vựng Flashcard IPA";

    const setOptionsHtml = state.vocabSets
      .filter((s) => s.status !== "archived")
      .map((s) => {
        const count = activeAll.filter((c) => String(c.setId) === String(s.id)).length;
        return `<option value="${s.id}" ${String(state.selectedSetId) === String(s.id) ? "selected" : ""}>
          [${escapeHtml(s.level)}] ${escapeHtml(s.title)} (${count} thẻ)
        </option>`;
      })
      .join("");

    let bodyHtml = "";

    if (filtered.length === 0) {
      bodyHtml = `
        <div class="lf-state lf-empty" style="padding:44px 24px;">
          <h3 class="text-h3">Không tìm thấy thẻ nào trong bộ lọc hiện tại</h3>
          <p class="text-body text-muted">
            ${
              state.filterStatus === "review"
                ? "Tuyệt vời! Bạn đã ghi nhớ tất cả thẻ trong bộ từ vựng này."
                : "Hãy thử đổi bộ từ vựng, bộ lọc trạng thái hoặc xóa từ khóa tìm kiếm."
            }
          </p>
          <button type="button" class="btn btn-primary mt-2" id="sf-btn-reset-filters">
            Hiển thị lại tất cả thẻ
          </button>
        </div>
      `;
    } else {
      const card = filtered[state.currentIndex];
      const setMeta = getSetInfo(card.setId);
      const defaultRate = getDefaultSpeechRate();
      const pos = card.partOfSpeech || "vocab";
      const tipText =
        STUDY_TIPS[pos.toLowerCase()] ||
        "Đọc to từ vựng kèm câu ví dụ 2–3 lần để kích hoạt trí nhớ âm thanh và ngữ cảnh.";

      const deckListHtml = filtered
        .map((item, idx) => {
          const isCur = idx === state.currentIndex;
          let itemCls = "sf-deck-item";
          if (isCur) itemCls += " is-active";
          else if (item.remembered) itemCls += " is-remembered";
          else itemCls += " is-review";

          return `
            <button type="button" class="${itemCls}" data-deck-idx="${idx}">
              <div class="sf-deck-word">${idx + 1}. ${escapeHtml(item.word)} ${isCur ? "•" : ""}</div>
              <div class="sf-deck-meta">
                ${isCur ? "Đang học" : item.remembered ? "✓ Đã ghi nhớ" : "• Cần ôn lại"}
              </div>
            </button>
          `;
        })
        .join("");

      bodyHtml = `
        <div class="sf-workspace-grid">
          <!-- Main Flashcard Stage -->
          <div class="sf-stage-col">
            <div class="flashcard-scene sf-scene">
              <div
                class="flashcard-3d sf-card-3d ${state.isFlipped ? "is-flipped" : ""}"
                id="sf-flashcard-3d"
                role="button"
                tabindex="0"
                aria-pressed="${state.isFlipped}"
                aria-label="Lật thẻ flashcard ${escapeHtml(card.word)}"
              >
                <!-- Front Face (Dark Forest / Teal matching Figma mockup) -->
                <div class="flashcard-face sf-face-front">
                  <div class="sf-face-top">
                    <span class="showcase-tag">MẶT TRƯỚC · TỪ VỰNG</span>
                    <div class="flex gap-2">
                      ${setMeta ? `<span class="showcase-tag">CEFR ${escapeHtml(setMeta.level)}</span>` : ""}
                      <span class="showcase-tag">${escapeHtml(pos)}</span>
                    </div>
                  </div>

                  <div class="sf-front-center">
                    <div class="sf-word">${escapeHtml(card.word)}</div>
                    <div class="ipa-text sf-ipa">${escapeHtml(card.ipa || "")}</div>

                    <div class="sf-audio-row">
                      <button type="button" class="sf-speak-btn" id="sf-btn-speak">
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                          <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                          <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                        </svg>
                        Nghe phát âm (${defaultRate}x)
                      </button>
                      <button type="button" class="sf-speak-btn sf-speak-slow" id="sf-btn-speak-slow">
                        Chậm 0.75x
                      </button>
                    </div>
                  </div>

                  <div class="sf-front-hint">
                    Nhấn Space hoặc chạm thẻ để lật xem nghĩa tiếng Việt ↻
                  </div>
                </div>

                <!-- Back Face (Meaning, Context Example & Spaced Repetition Tip) -->
                <div class="flashcard-face flashcard-back sf-face-back">
                  <div class="sf-face-top">
                    <span class="badge badge-teal">MẶT SAU · NGHĨA &amp; NGỮ CẢNH</span>
                    <span class="badge ${card.remembered ? "badge-success" : "badge-amber"}">
                      ${card.remembered ? "✓ Đã ghi nhớ" : "• Cần ôn lại"}
                    </span>
                  </div>

                  <div class="sf-back-body">
                    <div class="text-caption" style="font-weight:700;text-transform:uppercase;">Nghĩa tiếng Việt</div>
                    <div class="sf-meaning">${escapeHtml(card.meaning)}</div>
                    <div class="sf-back-word">
                      <strong>${escapeHtml(card.word)}</strong>
                      <span class="ipa-text">${escapeHtml(card.ipa || "")}</span>
                    </div>

                    <div class="sf-example-card">
                      <div class="flex items-center justify-between gap-2" style="margin-bottom:4px;">
                        <span class="text-caption" style="font-weight:800;color:var(--color-primary);">CÂU VÍ DỤ NGỮ CẢNH</span>
                        <button type="button" class="btn btn-ghost btn-sm" id="sf-btn-speak-example" style="min-height:28px;padding:0 8px;">
                          🔊 Nghe câu
                        </button>
                      </div>
                      <p class="text-body" style="font-weight:600;">“${escapeHtml(card.example)}”</p>
                    </div>

                    <div class="sf-tip-card">
                      <span class="text-caption" style="font-weight:800;color:var(--color-accent-hover);">MẸO GHI NHỚ (SPACED REPETITION)</span>
                      <p class="text-caption mt-2" style="color:var(--color-text-secondary);">${escapeHtml(tipText)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <!-- Spaced Repetition Decision Buttons (Phím 1 & Phím 2) -->
            <div class="sf-decision-grid">
              <button type="button" class="sf-decision-btn sf-btn-review" id="sf-mark-review" ${state.isSaving ? "disabled" : ""}>
                <strong>Cần ôn lại (Phím 1)</strong>
                <span>Giữ trong danh sách nhắc ôn phiên tiếp theo</span>
              </button>

              <button type="button" class="sf-decision-btn sf-btn-remember" id="sf-mark-remember" ${state.isSaving ? "disabled" : ""}>
                <strong>✓ Đã ghi nhớ (Phím 2)</strong>
                <span>Cập nhật trạng thái đã thuộc &amp; tăng tiến độ</span>
              </button>
            </div>

            <!-- Navigation Bar -->
            <div class="card sf-nav-bar">
              <button type="button" class="btn btn-secondary btn-sm" id="sf-btn-prev" ${state.currentIndex === 0 ? "disabled" : ""}>
                ← Thẻ trước
              </button>
              <button type="button" class="btn btn-primary btn-sm" id="sf-btn-flip">
                ${state.isFlipped ? "Quay về mặt trước (Space)" : "Lật mặt sau (Space)"}
              </button>
              <button type="button" class="btn btn-secondary btn-sm" id="sf-btn-next" ${state.currentIndex >= filtered.length - 1 ? "disabled" : ""}>
                Thẻ tiếp →
              </button>
              <button type="button" class="btn btn-ghost btn-sm" id="sf-btn-shuffle">
                Trộn ngẫu nhiên
              </button>
            </div>
          </div>

          <!-- Right Deck Sidebar -->
          <aside class="card sf-deck-panel" aria-label="Danh sách thẻ trong bộ">
            <div class="card-header" style="margin-bottom:12px;">
              <h2 class="card-title">Danh sách thẻ (${filtered.length})</h2>
              <span class="text-caption">${state.currentIndex + 1}/${filtered.length}</span>
            </div>
            <div class="sf-deck-list" id="sf-deck-list">
              ${deckListHtml}
            </div>
          </aside>
        </div>
      `;
    }

    root.innerHTML = `
      <section class="sf-header-card card mb-4">
        <div class="sf-header-top">
          <div>
            <h1 class="text-h3">${escapeHtml(headingTitle)}</h1>
            <p class="text-caption mt-2">
              Hỗ trợ phím tắt: <strong>Space</strong> (Lật thẻ) · <strong>Phím 1</strong> (Cần ôn) · <strong>Phím 2</strong> (Đã nhớ) · <strong>← / →</strong> (Chuyển thẻ)
            </p>
          </div>
          <span class="badge badge-teal">
            Đã nhớ ${totalRemembered} / ${scopedBySet.length} thẻ (${progressPct}%)
          </span>
        </div>

        <div class="preview-progress-track" style="margin:14px 0 16px;" aria-hidden="true">
          <div class="preview-progress-fill" style="width:${progressPct}%;"></div>
        </div>

        <div class="filter-bar" style="margin-bottom:0;">
          <div class="sf-select-wrap">
            <label class="text-caption" for="sf-set-select" style="font-weight:700;">Bộ từ vựng:</label>
            <select id="sf-set-select" class="form-select sf-set-select">
              <option value="ALL" ${state.selectedSetId === "ALL" ? "selected" : ""}>Tất cả bộ từ vựng (${activeAll.length} thẻ)</option>
              ${setOptionsHtml}
            </select>
          </div>

          <div class="chip-group" id="sf-status-filters" role="group" aria-label="Lọc trạng thái ghi nhớ">
            <button type="button" class="chip ${state.filterStatus === "ALL" ? "active" : ""}" data-filter="ALL">
              Tất cả (${scopedBySet.length})
            </button>
            <button type="button" class="chip ${state.filterStatus === "review" ? "active" : ""}" data-filter="review">
              Cần ôn lại (${totalReview})
            </button>
            <button type="button" class="chip ${state.filterStatus === "remembered" ? "active" : ""}" data-filter="remembered">
              Đã ghi nhớ (${totalRemembered})
            </button>
          </div>
        </div>
      </section>

      ${bodyHtml}
    `;

    // Bind filter controls
    document.getElementById("sf-set-select")?.addEventListener("change", (e) => {
      state.selectedSetId = e.target.value;
      state.currentIndex = 0;
      state.isFlipped = false;
      renderWorkspace();
    });

    document.getElementById("sf-status-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-filter]");
      if (!btn) return;
      state.filterStatus = btn.dataset.filter || "ALL";
      state.currentIndex = 0;
      state.isFlipped = false;
      renderWorkspace();
    });

    document.getElementById("sf-btn-reset-filters")?.addEventListener("click", () => {
      state.selectedSetId = "ALL";
      state.filterStatus = "ALL";
      state.searchQuery = "";
      const globalSearch = document.getElementById("lf-global-search");
      if (globalSearch) globalSearch.value = "";
      state.currentIndex = 0;
      state.isFlipped = false;
      renderWorkspace();
    });

    if (filtered.length === 0) return;

    const activeCard = filtered[state.currentIndex];
    const card3d = document.getElementById("sf-flashcard-3d");
    if (card3d) {
      card3d.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        flipCurrentCard();
      });
      card3d.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          flipCurrentCard();
        }
      });
    }

    document.getElementById("sf-btn-speak")?.addEventListener("click", (e) => {
      e.stopPropagation();
      speakEnglish(activeCard.word, getDefaultSpeechRate());
    });

    document.getElementById("sf-btn-speak-slow")?.addEventListener("click", (e) => {
      e.stopPropagation();
      speakEnglish(activeCard.word, 0.75);
    });

    document.getElementById("sf-btn-speak-example")?.addEventListener("click", (e) => {
      e.stopPropagation();
      speakEnglish(activeCard.example, getDefaultSpeechRate());
    });

    document.getElementById("sf-mark-review")?.addEventListener("click", () => markCardStatus(false));
    document.getElementById("sf-mark-remember")?.addEventListener("click", () => markCardStatus(true));
    document.getElementById("sf-btn-flip")?.addEventListener("click", flipCurrentCard);
    document.getElementById("sf-btn-shuffle")?.addEventListener("click", shuffleDeck);

    document.getElementById("sf-btn-prev")?.addEventListener("click", () => {
      if (state.currentIndex > 0) {
        state.currentIndex -= 1;
        state.isFlipped = false;
        renderWorkspace();
      }
    });

    document.getElementById("sf-btn-next")?.addEventListener("click", () => {
      if (state.currentIndex < filtered.length - 1) {
        state.currentIndex += 1;
        state.isFlipped = false;
        renderWorkspace();
      }
    });

    document.getElementById("sf-deck-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-deck-idx]");
      if (!btn) return;
      state.currentIndex = Number(btn.dataset.deckIdx) || 0;
      state.isFlipped = false;
      renderWorkspace();
    });
  }

  // Global keyboard shortcuts for fast flashcard study
  document.addEventListener("keydown", (e) => {
    const tag = (e.target?.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || e.target?.isContentEditable) {
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const filtered = getFilteredCards();
    if (filtered.length === 0) return;

    if (e.code === "Space" || e.key === " ") {
      e.preventDefault();
      flipCurrentCard();
    } else if (e.key === "1") {
      markCardStatus(false);
    } else if (e.key === "2") {
      markCardStatus(true);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      if (state.currentIndex > 0) {
        state.currentIndex -= 1;
        state.isFlipped = false;
        renderWorkspace();
      }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (state.currentIndex < filtered.length - 1) {
        state.currentIndex += 1;
        state.isFlipped = false;
        renderWorkspace();
      }
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === SETTINGS_KEY) {
      renderWorkspace();
    }
  });

  async function loadFlashcards() {
    renderLoading(root);
    try {
      const [topics, vocabSets, flashcards, users] = await Promise.all([
        api.getAll("topics"),
        api.getAll("vocabSets"),
        api.getAll("flashcards"),
        api.getAll("users"),
      ]);

      state.topics = Array.isArray(topics) ? topics : [];
      state.vocabSets = Array.isArray(vocabSets) ? vocabSets : [];
      state.allCards = Array.isArray(flashcards) ? flashcards : [];

      const freshUser = (Array.isArray(users) ? users : []).find(
        (u) => String(u.id) === String(sessionUser.id)
      );
      if (freshUser) {
        state.user = freshUser;
        setCurrentUser(freshUser);
      }

      renderWorkspace();
    } catch (err) {
      console.error("Failed to load flashcards:", err);
      renderError(root, loadFlashcards);
    }
  }

  loadFlashcards();
}
