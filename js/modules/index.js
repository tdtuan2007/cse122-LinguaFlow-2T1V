/* ==========================================================================
   LinguaFlow — Guest Landing Page Module (js/modules/index.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-05
   ========================================================================== */

import { api } from "../api.js";
import { renderLoading, renderEmpty, renderError, showToast } from "../main.js";
import { renderPublicHeader } from "./layout.js";

const LEVEL_BADGE_MAP = {
  A1: "badge-neutral",
  A2: "badge-info",
  B1: "badge-teal",
  B2: "badge-amber",
  C1: "badge-success",
};

let allTopics = [];
let allVocabSets = [];
let activeLevel = "ALL";

function escapeHtml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

function speakWord(text) {
  if (!("speechSynthesis" in window)) {
    showToast("Trình duyệt chưa hỗ trợ Web Speech API.", "error");
    return;
  }
  if (speakTimer) {
    clearTimeout(speakTimer);
    speakTimer = null;
  }
  window.speechSynthesis.cancel();

  const voice = pickEnglishVoice();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = voice?.lang || "en-US";
  if (voice) utterance.voice = voice;
  utterance.rate = 1.0;
  activeUtterance = utterance;

  speakTimer = setTimeout(() => {
    speakTimer = null;
    window.speechSynthesis.speak(utterance);
  }, 40);

  showToast(`Đang phát âm (1.0x): "${text}"`, "success");
}

function renderTopicsGrid() {
  const container = document.getElementById("topics-container");
  const countEl = document.getElementById("topics-result-count");
  if (!container) return;

  const activeTopics = allTopics.filter((t) => t.status !== "archived");
  const filtered =
    activeLevel === "ALL"
      ? activeTopics
      : activeTopics.filter((t) => String(t.level).toUpperCase() === activeLevel);

  if (countEl) {
    countEl.textContent = `${filtered.length} chủ đề phù hợp`;
  }

  if (filtered.length === 0) {
    renderEmpty(
      container,
      `Hiện chưa có chủ đề nào thuộc cấp độ ${escapeHtml(activeLevel)}. Hãy thử chọn cấp độ khác.`
    );
    return;
  }

  const cardsHtml = filtered
    .map((topic) => {
      const sets = allVocabSets.filter(
        (s) => String(s.topicId) === String(topic.id) && s.status !== "archived"
      );
      const totalCards = sets.reduce((sum, s) => sum + (Number(s.cardCount) || 0), 0);
      const badgeClass = LEVEL_BADGE_MAP[topic.level] || "badge-teal";

      const setsMarkup =
        sets.length > 0
          ? `<ul class="topic-set-list">
              ${sets
                .map(
                  (s) => `
                <li class="topic-set-item">
                  <span>${escapeHtml(s.title)}</span>
                  <span class="badge ${s.status === "published" ? "badge-success" : "badge-neutral"}">
                    ${Number(s.cardCount) || 0} thẻ
                  </span>
                </li>`
                )
                .join("")}
            </ul>`
          : `<p class="text-caption mt-2">Đang cập nhật bộ từ vựng cho chủ đề này.</p>`;

      return `
        <article class="card topic-card">
          <div class="topic-card-head">
            <span class="badge ${badgeClass}">CEFR ${escapeHtml(topic.level)}</span>
            <span class="text-caption">${sets.length} bộ · ${totalCards} thẻ</span>
          </div>
          <h3 class="text-h3 topic-card-title">${escapeHtml(topic.name)}</h3>
          <p class="text-body text-muted topic-card-desc">${escapeHtml(topic.description)}</p>
          ${setsMarkup}
          <div class="topic-card-footer">
            <a class="btn btn-secondary btn-sm" href="pages/visitor-preview.html#flashcard">
              Học thử mẫu
            </a>
            <a class="btn btn-primary btn-sm" href="pages/register.html">
              Bắt đầu học →
            </a>
          </div>
        </article>
      `;
    })
    .join("");

  container.innerHTML = `<div class="bento-grid-3">${cardsHtml}</div>`;
}

async function loadCatalog() {
  const container = document.getElementById("topics-container");
  const countEl = document.getElementById("topics-result-count");
  renderLoading(container);
  if (countEl) countEl.textContent = "Đang tải...";

  try {
    const [topics, vocabSets, flashcards] = await Promise.all([
      api.getAll("topics"),
      api.getAll("vocabSets"),
      api.getAll("flashcards"),
    ]);

    allTopics = Array.isArray(topics) ? topics : [];
    allVocabSets = Array.isArray(vocabSets) ? vocabSets : [];

    const activeTopicCount = allTopics.filter((t) => t.status !== "archived").length;
    const totalCardsInSets = allVocabSets.reduce((sum, s) => sum + (Number(s.cardCount) || 0), 0);

    const topicsMetric = document.getElementById("metric-topics-count");
    if (topicsMetric && activeTopicCount > 0) {
      topicsMetric.textContent = `${activeTopicCount} Chủ đề`;
    }

    const cardsMetric = document.getElementById("metric-cards-count");
    if (cardsMetric && (totalCardsInSets > 0 || flashcards.length > 0)) {
      cardsMetric.textContent = `${totalCardsInSets || flashcards.length}+ Thẻ IPA`;
    }

    renderTopicsGrid();
  } catch (err) {
    console.error("Failed to load catalog on index:", err);
    if (countEl) countEl.textContent = "Lỗi tải dữ liệu";
    renderError(container, loadCatalog);
  }
}

function bindEvents() {
  const filterGroup = document.getElementById("level-filter-group");
  if (filterGroup) {
    filterGroup.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-level]");
      if (!btn) return;
      activeLevel = btn.dataset.level || "ALL";
      filterGroup.querySelectorAll(".chip").forEach((chip) => {
        chip.classList.toggle("active", chip === btn);
      });
      renderTopicsGrid();
    });
  }

  const speakBtn = document.getElementById("hero-speak-btn");
  if (speakBtn) {
    speakBtn.addEventListener("click", () => speakWord("accomplish"));
  }
}

function init() {
  renderPublicHeader({ containerId: "public-header", activePage: "index" });
  bindEvents();
  loadCatalog();
}

init();
