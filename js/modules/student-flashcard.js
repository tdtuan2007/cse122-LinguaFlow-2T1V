/* ==========================================================================
   LinguaFlow — Student Flashcard 3D Module (js/modules/student-flashcard.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-06 (Điểm nhấn 1: Flashcard IPA)
   ========================================================================== */

import { api } from "../api.js";
import {
  requireRole,
  setCurrentUser,
  renderLoading,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const sessionUser = requireRole(["student", "admin"]);

if (sessionUser) {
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
    currentIndex: 0,
    isFlipped: false,
  };

  renderAppShell({
    role: "student",
    activePage: "student-flashcard",
    pageTitle: "Luyện Flashcard 2 mặt IPA",
    pageSubtitle: "Chạm thẻ để lật 3D · Nghe phát âm IPA · Đánh dấu Ghi nhớ hoặc Cần ôn",
    searchPlaceholder: "Tìm từ tiếng Anh, nghĩa tiếng Việt, ví dụ...",
    showSearch: true,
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

  function speakEnglish(text, rate = 0.96) {
    if (!("speechSynthesis" in window)) {
      showToast("Trình duyệt không hỗ trợ phát âm Web Speech API.", "error");
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = rate;
    window.speechSynthesis.speak(utterance);
    showToast(`Đang đọc (${rate}x): "${text}"`, "success");
  }

  function getSetInfo(setId) {
    return state.vocabSets.find((s) => String(s.id) === String(setId)) || null;
  }

  function flipCurrentCard() {
    const el = document.getElementById("sf-flashcard-3d");
    if (!el) return;
    state.isFlipped = !state.isFlipped;
    el.classList.toggle("is-flipped", state.isFlipped);
    el.setAttribute("aria-pressed", String(state.isFlipped));
    const flipBtn = document.getElementById("sf-btn-flip");
    if (flipBtn) {
      flipBtn.textContent = state.isFlipped ? "Quay về mặt trước" : "Lật mặt sau";
    }
  }

  function renderWorkspace() {
    const activeAll = state.allCards.filter((c) => c.status !== "archived");
    const totalRemembered = activeAll.filter((c) => Boolean(c.remembered)).length;
    const progressPct =
      activeAll.length > 0 ? Math.round((totalRemembered / activeAll.length) * 100) : 0;

    if (state.currentIndex >= activeAll.length) {
      state.currentIndex = Math.max(0, activeAll.length - 1);
    }

    if (activeAll.length === 0) {
      root.innerHTML = `
        <div class="lf-state lf-empty" style="padding:44px 24px;">
          <h3 class="text-h3">Chưa có thẻ từ vựng nào trong hệ thống</h3>
        </div>
      `;
      return;
    }

    const card = activeAll[state.currentIndex];
    const setMeta = getSetInfo(card.setId);
    const pos = card.partOfSpeech || "vocab";
    const tipText =
      STUDY_TIPS[pos.toLowerCase()] ||
      "Đọc to từ vựng kèm câu ví dụ 2–3 lần để kích hoạt trí nhớ âm thanh và ngữ cảnh.";

    root.innerHTML = `
      <section class="sf-header-card card mb-4">
        <div class="sf-header-top">
          <div>
            <h1 class="text-h3">Tất cả bộ từ vựng Flashcard IPA</h1>
            <p class="text-caption mt-2">
              Thẻ ${state.currentIndex + 1} / ${activeAll.length} · Chạm thẻ để lật xem nghĩa tiếng Việt &amp; câu ví dụ
            </p>
          </div>
          <span class="badge badge-teal">
            Đã nhớ ${totalRemembered} / ${activeAll.length} thẻ (${progressPct}%)
          </span>
        </div>

        <div class="preview-progress-track" style="margin:14px 0 0;" aria-hidden="true">
          <div class="preview-progress-fill" style="width:${progressPct}%;"></div>
        </div>
      </section>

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
            <!-- Front Face -->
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
                    Nghe phát âm (US)
                  </button>
                  <button type="button" class="sf-speak-btn sf-speak-slow" id="sf-btn-speak-slow">
                    Chậm 0.75x
                  </button>
                </div>
              </div>

              <div class="sf-front-hint">
                Chạm thẻ để lật xem nghĩa tiếng Việt ↻
              </div>
            </div>

            <!-- Back Face -->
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

        <!-- Navigation Bar -->
        <div class="card sf-nav-bar">
          <button type="button" class="btn btn-secondary btn-sm" id="sf-btn-prev" ${state.currentIndex === 0 ? "disabled" : ""}>
            ← Thẻ trước
          </button>
          <button type="button" class="btn btn-primary btn-sm" id="sf-btn-flip">
            ${state.isFlipped ? "Quay về mặt trước" : "Lật mặt sau"}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="sf-btn-next" ${state.currentIndex >= activeAll.length - 1 ? "disabled" : ""}>
            Thẻ tiếp →
          </button>
        </div>
      </div>
    `;

    const card3d = document.getElementById("sf-flashcard-3d");
    if (card3d) {
      card3d.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        flipCurrentCard();
      });
      card3d.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          flipCurrentCard();
        }
      });
    }

    document.getElementById("sf-btn-speak")?.addEventListener("click", (e) => {
      e.stopPropagation();
      speakEnglish(card.word, 0.96);
    });

    document.getElementById("sf-btn-speak-slow")?.addEventListener("click", (e) => {
      e.stopPropagation();
      speakEnglish(card.word, 0.72);
    });

    document.getElementById("sf-btn-speak-example")?.addEventListener("click", (e) => {
      e.stopPropagation();
      speakEnglish(card.example, 0.92);
    });

    document.getElementById("sf-btn-flip")?.addEventListener("click", flipCurrentCard);

    document.getElementById("sf-btn-prev")?.addEventListener("click", () => {
      if (state.currentIndex > 0) {
        state.currentIndex -= 1;
        state.isFlipped = false;
        renderWorkspace();
      }
    });

    document.getElementById("sf-btn-next")?.addEventListener("click", () => {
      if (state.currentIndex < activeAll.length - 1) {
        state.currentIndex += 1;
        state.isFlipped = false;
        renderWorkspace();
      }
    });
  }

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
