/* ==========================================================================
   LinguaFlow — Student Flashcard 3D & AI-1 Contextual Vocabulary Module
   (js/modules/student-flashcard.js)
   SV1 — Nguyễn Hoàng Tùng (2551271233) · TASK-06 & TASK-14 (AI-1)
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
  const AI_NOTES_STORAGE_KEY = "linguaflow_ai_vocab_notes";

  const STUDY_TIPS = {
    noun: "Danh từ: hãy đặt cụm danh từ với tính từ hoặc động từ quen thuộc (collocation) để nhớ lâu.",
    verb: "Động từ: luyện đọc kèm thì quá khứ/hiện tại hoàn thành và ghép trực tiếp với tân ngữ trong ví dụ.",
    adjective: "Tính từ: liên hệ với 1 từ đồng nghĩa và 1 từ trái nghĩa để mở rộng mạng lưới từ vựng.",
    adverb: "Trạng từ: chú ý vị trí đứng trước động từ thường hoặc sau động từ to-be.",
  };

  const AI_CONTEXT_META = {
    communication: {
      label: "Giao tiếp",
      tone: "tự nhiên, gần gũi trong hội thoại hằng ngày",
      register: "thân mật – bán trang trọng",
    },
    academic: {
      label: "Học thuật",
      tone: "chính xác, khách quan trong bài luận và thuyết trình đại học",
      register: "trang trọng – học thuật",
    },
    work: {
      label: "Công việc",
      tone: "chuyên nghiệp, rõ ràng trong email, cuộc họp và phỏng vấn",
      register: "chuyên nghiệp – công sở",
    },
  };

  const POS_LABEL_VI = {
    noun: "Danh từ (noun)",
    verb: "Động từ (verb)",
    adjective: "Tính từ (adjective)",
    adverb: "Trạng từ (adverb)",
    vocab: "Từ vựng (vocab)",
  };

  // Curated rule-based contextual lexicon for seed cards (zero paid LLM calls)
  const AI_LEXICON_DB = {
    sibling: {
      synonyms: [
        { word: "brother or sister", nuance: "cách nói trực tiếp trong giao tiếp" },
        { word: "kin", nuance: "trang trọng, học thuật hơn (họ hàng ruột thịt)" },
        { word: "twin / older sibling", nuance: "mở rộng cụm từ tự nhiên theo độ tuổi" },
      ],
      contexts: {
        communication: {
          examples: [
            "Do you have any siblings, or are you an only child?",
            "My younger sibling and I always call each other on Sunday evenings.",
          ],
          usageNote:
            "Dùng dạng số nhiều 'siblings' khi hỏi chung chung về anh chị em trong hội thoại mà không cần phân biệt giới tính.",
        },
        academic: {
          examples: [
            "Several sociological studies examine how sibling relationships shape emotional intelligence.",
            "Growing up with an older sibling often accelerates early language acquisition.",
          ],
          usageNote:
            "Trong văn học thuật, 'sibling' thường đi kèm danh từ ghép như 'sibling rivalry', 'sibling bond' hoặc 'sibling dynamics'.",
        },
        work: {
          examples: [
            "I will take Friday off to attend my sibling's graduation ceremony.",
            "Our company family-leave policy also covers urgent care for a close sibling.",
          ],
          usageNote:
            "Dùng 'sibling' trong email công việc hoặc hồ sơ nhân sự để giữ cách diễn đạt trung lập, trang trọng và gọn gàng.",
        },
      },
    },
    "extended family": {
      synonyms: [
        { word: "relatives", nuance: "người thân họ hàng nói chung" },
        { word: "wider family", nuance: "gia đình mở rộng, tự nhiên trong nói & viết" },
        { word: "family network", nuance: "mạng lưới gia đình (ngữ cảnh học thuật/xã hội)" },
      ],
      contexts: {
        communication: {
          examples: [
            "Our whole extended family rents a big house by the beach every summer.",
            "It is noisy when my extended family gets together, but everyone has a great time.",
          ],
          usageNote:
            "Thường đi với các động từ 'gather with', 'get together with' hoặc 'stay close to' khi kể về dịp lễ Tết.",
        },
        academic: {
          examples: [
            "In many Asian societies, the extended family plays a vital role in childcare and elder support.",
            "Urbanization has gradually shifted household structures from the extended family to the nuclear family.",
          ],
          usageNote:
            "Thường được đối chiếu trực tiếp với 'nuclear family' (gia đình hạt nhân) trong bài luận IELTS/học thuật chủ đề xã hội.",
        },
        work: {
          examples: [
            "Flexible remote hours help employees balance demanding projects with extended family commitments.",
            "Several colleagues are traveling back to their hometowns to celebrate with their extended family.",
          ],
          usageNote:
            "Dùng kết hợp 'extended family commitments / responsibilities' khi trao đổi lịch nghỉ phép hoặc chế độ phúc lợi.",
        },
      },
    },
    deadline: {
      synonyms: [
        { word: "due date", nuance: "ngày đến hạn nộp bài/công việc" },
        { word: "time limit", nuance: "giới hạn thời gian hoàn thành" },
        { word: "cutoff", nuance: "mốc chốt cuối cùng (công sở/hệ thống)" },
      ],
      contexts: {
        communication: {
          examples: [
            "I cannot go out tonight because I have a tight deadline tomorrow morning.",
            "Did you manage to beat the deadline for registering the course?",
          ],
          usageNote:
            "Ghi nhớ 3 collocation thông dụng: 'meet a deadline' (kịp hạn), 'miss a deadline' (trễ hạn), 'tight deadline' (hạn gấp).",
        },
        academic: {
          examples: [
            "Students must submit their final research paper before the official deadline to avoid penalties.",
            "Setting intermediate milestones prevents last-minute stress ahead of an assignment deadline.",
          ],
          usageNote:
            "Trong môi trường đại học, hay kết hợp 'assignment deadline', 'submission deadline' và 'request a deadline extension'.",
        },
        work: {
          examples: [
            "Let's confirm the sprint deadline today so every developer can plan their tasks.",
            "We delivered the client prototype two days ahead of the agreed deadline.",
          ],
          usageNote:
            "Dùng 'ahead of the deadline' (trước hạn) hoặc 'push back the deadline' (lùi hạn) để giao tiếp chuyên nghiệp trong nhóm.",
        },
      },
    },
    collaborate: {
      synonyms: [
        { word: "cooperate", nuance: "hợp tác hỗ trợ lẫn nhau" },
        { word: "team up", nuance: "phối hợp theo nhóm (tự nhiên, giao tiếp)" },
        { word: "partner with", nuance: "đồng hành đối tác (công việc/dự án)" },
      ],
      contexts: {
        communication: {
          examples: [
            "Let's collaborate on the class video so we can finish it faster and make it fun.",
            "I love collaborating with friends who bring fresh creative ideas.",
          ],
          usageNote:
            "Cấu trúc chuẩn: 'collaborate with + người/nhóm + on + dự án/nhiệm vụ' (luôn đi kèm giới từ 'with' và 'on').",
        },
        academic: {
          examples: [
            "Universities increasingly collaborate with international labs to publish high-impact research.",
            "Peer learning encourages students to collaborate effectively while solving complex case studies.",
          ],
          usageNote:
            "Kết hợp trạng từ học thuật như 'collaborate closely / effectively / across disciplines' để nâng điểm bài viết B1–B2.",
        },
        work: {
          examples: [
            "Frontend and UX designers collaborate daily through Figma and Git pull requests.",
            "Our engineering squad will collaborate with the QA team before the Friday release.",
          ],
          usageNote:
            "Rất phổ biến trong CV và phỏng vấn: 'collaborate cross-functionally with...' (phối hợp liên phòng ban).",
        },
      },
    },
    "boarding pass": {
      synonyms: [
        { word: "flight pass", nuance: "thẻ lên chuyến bay (giao tiếp ngắn gọn)" },
        { word: "boarding card", nuance: "cách gọi tương đương chuẩn Anh-Anh" },
        { word: "e-ticket pass", nuance: "thẻ lên máy bay điện tử trên điện thoại" },
      ],
      contexts: {
        communication: {
          examples: [
            "Could you show me your boarding pass and passport, please?",
            "I downloaded my mobile boarding pass so I do not have to wait at the check-in desk.",
          ],
          usageNote:
            "Dùng với động từ 'print / scan / download / show a boarding pass' trong mọi tình huống giao tiếp tại sân bay.",
        },
        academic: {
          examples: [
            "Digital boarding passes significantly reduce paper waste across modern aviation hubs.",
            "Biometric airport systems are gradually replacing the traditional printed boarding pass.",
          ],
          usageNote:
            "Trong bài luận công nghệ & du lịch, hay dùng cụm 'digital boarding pass' hoặc 'mobile boarding pass'.",
        },
        work: {
          examples: [
            "Please keep your boarding pass receipt to claim travel reimbursement after the business trip.",
            "The travel coordinator emailed my boarding pass two hours before departure.",
          ],
          usageNote:
            "Trong công tác công ty, thường đi kèm 'boarding pass stub / receipt' khi thanh toán chi phí công tác.",
        },
      },
    },
    interface: {
      synonyms: [
        { word: "UI / layout", nuance: "giao diện người dùng trong phần mềm" },
        { word: "front end", nuance: "lớp tương tác phía người dùng" },
        { word: "dashboard", nuance: "bảng điều khiển trực quan (tùy ngữ cảnh app)" },
      ],
      contexts: {
        communication: {
          examples: [
            "This language app has a clean interface, so my parents figured it out right away.",
            "I switched the interface to Dark Mode because it feels much easier on my eyes at night.",
          ],
          usageNote:
            "Thường đi với tính từ mô tả trải nghiệm: 'clean / intuitive / user-friendly / responsive interface'.",
        },
        academic: {
          examples: [
            "Human-computer interaction studies show that a cluttered interface increases cognitive load.",
            "The paper proposes an adaptive interface that personalizes study cues for B1–B2 learners.",
          ],
          usageNote:
            "Trong tài liệu CNTT & học thuật, 'interface' còn mang nghĩa giao diện lập trình ('API / system interface').",
        },
        work: {
          examples: [
            "We redesigned the mobile interface so every touch target meets the 44px accessibility guideline.",
            "The client praised how fast our team refined the checkout interface after usability testing.",
          ],
          usageNote:
            "Khi báo cáo dự án web, kết hợp 'user interface (UI)', 'responsive interface', hoặc 'interface specification'.",
        },
      },
    },
    nutritious: {
      synonyms: [
        { word: "wholesome", nuance: "lành mạnh, bổ dưỡng tự nhiên" },
        { word: "nourishing", nuance: "nuôi dưỡng cơ thể tốt, sắc thái trang trọng" },
        { word: "nutrient-rich", nuance: "giàu dưỡng chất (học thuật/dinh dưỡng)" },
      ],
      contexts: {
        communication: {
          examples: [
            "Even when I am busy with exams, I try to cook a quick, nutritious meal at home.",
            "Fresh fruit and yogurt make a much more nutritious snack than potato chips.",
          ],
          usageNote:
            "Là tính từ đứng trước danh từ chỉ thực phẩm/bữa ăn: 'a nutritious breakfast / meal / snack / diet'.",
        },
        academic: {
          examples: [
            "Access to affordable, nutritious food is a primary determinant of public health outcomes.",
            "Nutritionists emphasize that a balanced and nutritious diet supports long-term memory retention.",
          ],
          usageNote:
            "Tránh nhầm lẫn 'nutritious' (bổ dưỡng — nói về thức ăn) với 'nutritional' (thuộc về dinh dưỡng, VD: nutritional value).",
        },
        work: {
          examples: [
            "The company canteen introduced more nutritious lunch options to boost afternoon productivity.",
            "Our wellness program shares simple recipes for nutritious office lunches under 15 minutes.",
          ],
          usageNote:
            "Phù hợp khi trao đổi về phúc lợi nhân viên ('workplace wellness') hoặc nội dung marketing ngành thực phẩm.",
        },
      },
    },
    accomplish: {
      synonyms: [
        { word: "achieve", nuance: "đạt được mục tiêu lớn (phổ biến nhất)" },
        { word: "complete", nuance: "hoàn tất trọn vẹn nhiệm vụ" },
        { word: "fulfill", nuance: "thực hiện trọn vẹn cam kết/kế hoạch" },
      ],
      contexts: {
        communication: {
          examples: [
            "I feel so proud of everything we managed to accomplish together this semester.",
            "Breaking a huge goal into small daily steps makes it much easier to accomplish.",
          ],
          usageNote:
            "Là ngoại động từ (cần tân ngữ trực tiếp): 'accomplish a goal / task / mission / milestone'.",
        },
        academic: {
          examples: [
            "Consistent spaced repetition enables learners to accomplish higher vocabulary retention rates.",
            "The study evaluates how effectively autonomous study tools help students accomplish course objectives.",
          ],
          usageNote:
            "Dùng dạng danh từ 'accomplishment' (thành tựu) hoặc phân từ 'accomplished' (tài giỏi) để đa dạng hóa câu viết học thuật.",
        },
        work: {
          examples: [
            "Our team accomplished all sprint milestones two days before the final demo.",
            "Clear priorities help engineers accomplish high-impact features without burning out.",
          ],
          usageNote:
            "Rất mạnh khi viết mô tả thành tích công việc (resume/review): 'accomplished 100% on-time delivery...'.",
        },
      },
    },
  };

  function loadSavedAiNotes() {
    try {
      const raw = localStorage.getItem(AI_NOTES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function persistAiNoteToStorage(cardId, payload) {
    try {
      const all = loadSavedAiNotes();
      all[String(cardId)] = payload;
      localStorage.setItem(AI_NOTES_STORAGE_KEY, JSON.stringify(all));
    } catch {
      // Ignore storage quota errors
    }
  }

  function getSavedAiNoteForCard(card) {
    if (!card) return null;
    const stored = loadSavedAiNotes()[String(card.id)];
    if (stored) return stored;
    if (card.aiNote || (Array.isArray(card.aiSynonyms) && card.aiSynonyms.length > 0)) {
      return {
        example: card.example || "",
        usageNote: card.aiNote || "",
        synonyms: Array.isArray(card.aiSynonyms) ? card.aiSynonyms : [],
        contextLabel: card.aiContext || "",
        savedAt: card.updatedAt || "",
      };
    }
    return null;
  }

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
    // AI-1 Contextual Vocabulary Assistant (7-step UX state machine)
    ai: {
      cardId: null,
      context: "communication", // communication | academic | work
      situation: "",
      validationError: "",
      step: "input", // input | validation_error | processing | result | editing | saved | rejected
      result: null,
      editExampleDraft: "",
      editNoteDraft: "",
      editError: "",
      isSavingAi: false,
      rejectedNotice: "",
    },
  };

  let aiProcessingTimer = null;

  renderAppShell({
    role: "student",
    activePage: "student-flashcard",
    pageTitle: "Luyện Flashcard 2 mặt IPA",
    pageSubtitle: "Chạm thẻ để lật 3D · Nghe phát âm IPA · Trợ lý AI-1 gợi ý từ vựng theo ngữ cảnh",
    searchPlaceholder: "Tìm từ tiếng Anh, nghĩa tiếng Việt, ví dụ...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      state.currentIndex = 0;
      state.isFlipped = false;
      resetAiTransientState();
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

  function resetAiTransientState() {
    if (aiProcessingTimer) {
      clearTimeout(aiProcessingTimer);
      aiProcessingTimer = null;
    }
    state.ai.validationError = "";
    state.ai.step = "input";
    state.ai.result = null;
    state.ai.editExampleDraft = "";
    state.ai.editNoteDraft = "";
    state.ai.editError = "";
    state.ai.isSavingAi = false;
    state.ai.rejectedNotice = "";
  }

  function ensureAiSyncedToCard(card) {
    const nextId = card ? String(card.id) : null;
    if (state.ai.cardId !== nextId) {
      state.ai.cardId = nextId;
      state.ai.situation = "";
      resetAiTransientState();
    }
  }

  // Rule-based AI-1 generator: works for all seed cards AND any teacher-created card
  function generateAiVocabContext(card, contextKey, customSituation = "") {
    const word = String(card.word || "").trim();
    const key = word.toLowerCase();
    const pos = String(card.partOfSpeech || "noun").toLowerCase();
    const posVi = POS_LABEL_VI[pos] || POS_LABEL_VI.vocab;
    const setMeta = getSetInfo(card.setId);
    const cefr = setMeta?.level || "B1";
    const ctxMeta = AI_CONTEXT_META[contextKey] || AI_CONTEXT_META.communication;
    const trimmedSit = customSituation.trim();

    let examples = [];
    let usageNote = "";
    let synonyms = [];

    const curated = AI_LEXICON_DB[key];
    if (curated && curated.contexts[contextKey]) {
      const ctxData = curated.contexts[contextKey];
      examples = [...ctxData.examples];
      usageNote = ctxData.usageNote;
      synonyms = [...curated.synonyms];
    } else {
      // Rule-based fallback by partOfSpeech + contextKey
      if (pos === "verb") {
        const templates = {
          communication: [
            `I try to ${word} clearly whenever I talk with my classmates.`,
            `Can you show me how you usually ${word} in daily conversations?`,
          ],
          academic: [
            `Researchers aim to ${word} key findings accurately in their final report.`,
            `Students at CEFR ${cefr} should practice how to ${word} ideas in structured essays.`,
          ],
          work: [
            `Our team plans to ${word} this requirement before the weekly review meeting.`,
            `Learning how to ${word} efficiently helps you stand out during a job interview.`,
          ],
        };
        examples = templates[contextKey] || templates.communication;
        usageNote = `Động từ "${word}" (${card.meaning}): chú ý chia thì phù hợp và kết hợp trạng từ/tân ngữ theo ngữ cảnh ${ctxMeta.label.toLowerCase()}.`;
        synonyms = [
          { word: "perform / carry out", nuance: "cụm động từ thay thế thông dụng" },
          { word: "manage to do", nuance: "nhấn mạnh kết quả thực hiện (giao tiếp)" },
          { word: "execute", nuance: "sắc thái trang trọng trong công việc/học thuật" },
        ];
      } else if (pos === "adjective") {
        const templates = {
          communication: [
            `Everyone agreed that the experience was surprisingly ${word} and memorable.`,
            `Choosing a more ${word} option makes everyday life much simpler.`,
          ],
          academic: [
            `The study highlights why a ${word} approach produces stronger long-term outcomes.`,
            `Evidence suggests that maintaining ${word} habits directly improves student focus.`,
          ],
          work: [
            `Our manager recommended a more ${word} solution to improve team efficiency.`,
            `Presenting a clear and ${word} proposal leaves a strong impression on clients.`,
          ],
        };
        examples = templates[contextKey] || templates.communication;
        usageNote = `Tính từ "${word}" (${card.meaning}): thường đứng trước danh từ hoặc sau động từ nối (be/seem/become) trong câu ${ctxMeta.register}.`;
        synonyms = [
          { word: "beneficial", nuance: "có ích, sắc thái học thuật (B2)" },
          { word: "effective", nuance: "hiệu quả, phổ biến trong công việc" },
          { word: "valuable", nuance: "đáng giá, dùng tốt trong cả nói và viết" },
        ];
      } else {
        const templates = {
          communication: [
            `We talked about "${word}" during our study group this afternoon.`,
            `Understanding the right ${word} makes daily English conversations much smoother.`,
          ],
          academic: [
            `In this essay, the concept of ${word} is analyzed from a practical student perspective.`,
            `Mastering core vocabulary such as "${word}" strengthens academic writing at level ${cefr}.`,
          ],
          work: [
            `Please double-check the ${word} details before sending our update to the team.`,
            `Clear communication about ${word} helps colleagues stay aligned on project goals.`,
          ],
        };
        examples = templates[contextKey] || templates.communication;
        usageNote = `Danh từ "${word}" (${card.meaning}): kết hợp với mạo từ/tính từ phù hợp và các động từ đi kèm (collocation) trong bối cảnh ${ctxMeta.label.toLowerCase()}.`;
        synonyms = [
          { word: "key term", nuance: "khái niệm trọng tâm trong chủ đề" },
          { word: "core element", nuance: "yếu tố cốt lõi (học thuật/công việc)" },
          { word: "related expression", nuance: "cách diễn đạt gần nghĩa tùy ngữ cảnh" },
        ];
      }
    }

    // Adapt Example #2 when learner provides an optional custom situation
    if (trimmedSit) {
      const sitLower = trimmedSit.toLowerCase();
      let sitEn = "this target scenario";
      if (/phỏng vấn|interview|xin việc|cv/.test(sitLower)) {
        sitEn = "a job interview";
      } else if (/thuyết trình|presentation|báo cáo|bảo vệ/.test(sitLower)) {
        sitEn = "a class presentation";
      } else if (/ielts|luận|essay|thi|exam|học thuật/.test(sitLower)) {
        sitEn = "an IELTS writing task";
      } else if (/sân bay|du lịch|khách sạn|travel|airport|hotel/.test(sitLower)) {
        sitEn = "an international trip";
      } else if (/họp|meeting|nhóm|team|dự án|project/.test(sitLower)) {
        sitEn = "a team project meeting";
      } else if (/email|thư|khách hàng|client/.test(sitLower)) {
        sitEn = "a professional email";
      } else if (/gia đình|bạn bè|hàng ngày|cafe|mua sắm/.test(sitLower)) {
        sitEn = "an everyday conversation";
      } else if (/^[a-zA-Z0-9\s,'-]+$/.test(trimmedSit)) {
        sitEn = trimmedSit;
      }

      if (pos === "verb") {
        examples[1] = `During ${sitEn}, you can naturally ${word} to express "${card.meaning}" with confidence.`;
      } else if (pos === "adjective") {
        examples[1] = `In ${sitEn}, describing something as "${word}" clearly conveys "${card.meaning}".`;
      } else {
        examples[1] = `When preparing for ${sitEn}, using "${word}" accurately helps highlight "${card.meaning}".`;
      }
      usageNote = `${usageNote} (Đã điều chỉnh ngữ cảnh riêng theo tình huống: "${trimmedSit}".)`;
    }

    const explanation = [
      `• Phân tích từ loại & cấp độ: "${word}" là ${posVi} thuộc bộ từ cấp độ CEFR ${cefr} — cấu trúc câu ví dụ được giữ độ dài vừa phải, đúng trọng tâm ngữ pháp ${cefr}.`,
      `• Lý do chọn ngữ cảnh "${ctxMeta.label}": AI chọn sắc thái ${ctxMeta.register}, câu ví dụ mang tính ${ctxMeta.tone}${
        trimmedSit ? ` và lồng ghép mục tiêu cá nhân "${trimmedSit}" vào câu ví dụ #2.` : "."
      }`,
      `• Lý do chọn 3 từ đồng nghĩa (${synonyms.map((s) => s.word).join(", ")}): giúp bạn phân biệt sắc thái giữa giao tiếp thường ngày, công việc và bài viết học thuật để tránh lặp từ.`,
    ];

    return {
      word,
      posVi,
      cefr,
      contextKey,
      contextLabel: ctxMeta.label,
      situation: trimmedSit,
      examples,
      usageNote,
      synonyms,
      explanation,
    };
  }

  function validateAiInput(card, rawSituation) {
    if (!card || !card.word) {
      return "Không tìm thấy thẻ từ vựng hợp lệ để phân tích.";
    }
    const raw = String(rawSituation ?? "");
    if (raw.length === 0) {
      return ""; // Custom situation is optional
    }
    const trimmed = raw.trim();
    const alphaNumChars = trimmed.match(/[a-zA-Z0-9À-ỹ]/g) || [];
    if (trimmed.length < 3 || alphaNumChars.length < 3) {
      return "Tình huống tùy chọn phải có ít nhất 3 ký tự chữ/số (không chỉ khoảng trắng hoặc ký tự đặc biệt).";
    }
    return "";
  }

  function runAiAssistant(card) {
    const errMsg = validateAiInput(card, state.ai.situation);
    if (errMsg) {
      state.ai.validationError = errMsg;
      state.ai.step = "validation_error";
      state.ai.result = null;
      state.ai.rejectedNotice = "";
      showToast("Vui lòng kiểm tra lại tình huống tùy chọn trước khi chạy AI.", "error");
      renderWorkspace();
      document.getElementById("sf-ai-situation")?.focus();
      return;
    }

    if (aiProcessingTimer) {
      clearTimeout(aiProcessingTimer);
      aiProcessingTimer = null;
    }

    state.ai.validationError = "";
    state.ai.editError = "";
    state.ai.rejectedNotice = "";
    state.ai.step = "processing";
    renderWorkspace();

    const targetCardId = String(card.id);
    const chosenContext = state.ai.context;
    const chosenSituation = state.ai.situation;

    aiProcessingTimer = setTimeout(() => {
      aiProcessingTimer = null;
      const latestCards = getFilteredCards();
      const latestCard = latestCards[state.currentIndex];
      if (!latestCard || String(latestCard.id) !== targetCardId) return;

      const generated = generateAiVocabContext(latestCard, chosenContext, chosenSituation);
      state.ai.result = generated;
      state.ai.step = "result";
      renderWorkspace();
    }, 520);
  }

  async function saveAiSuggestionToCard(card, exampleText, usageNoteText, synonymsList, contextLabel) {
    if (!card || state.ai.isSavingAi) return;
    state.ai.isSavingAi = true;
    renderWorkspace();

    const savedPayload = {
      example: exampleText.trim(),
      usageNote: usageNoteText.trim(),
      synonyms: synonymsList,
      contextLabel,
      savedAt: new Date().toISOString(),
    };

    try {
      const updated = await api.update("flashcards", card.id, {
        example: savedPayload.example,
        aiNote: savedPayload.usageNote,
        aiSynonyms: savedPayload.synonyms,
        aiContext: savedPayload.contextLabel,
      });

      persistAiNoteToStorage(card.id, savedPayload);

      const idxInAll = state.allCards.findIndex((c) => String(c.id) === String(card.id));
      if (idxInAll !== -1) {
        state.allCards[idxInAll] = {
          ...state.allCards[idxInAll],
          ...(updated || {}),
          example: savedPayload.example,
          aiNote: savedPayload.usageNote,
          aiSynonyms: savedPayload.synonyms,
          aiContext: savedPayload.contextLabel,
        };
      }

      state.ai.step = "saved";
      state.ai.editError = "";
      showToast(`Đã lưu ví dụ & ghi chú AI (${contextLabel}) cho thẻ "${card.word}"!`, "success");
    } catch (err) {
      console.error("Failed to save AI vocabulary note:", err);
      persistAiNoteToStorage(card.id, savedPayload);
      const idxInAll = state.allCards.findIndex((c) => String(c.id) === String(card.id));
      if (idxInAll !== -1) {
        state.allCards[idxInAll] = {
          ...state.allCards[idxInAll],
          example: savedPayload.example,
          aiNote: savedPayload.usageNote,
          aiSynonyms: savedPayload.synonyms,
          aiContext: savedPayload.contextLabel,
        };
      }
      state.ai.step = "saved";
      showToast(`Đã lưu ghi chú AI vào LocalStorage cho thẻ "${card.word}"!`, "success");
    } finally {
      state.ai.isSavingAi = false;
      renderWorkspace();
    }
  }

  function shuffleDeck() {
    for (let i = state.allCards.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.allCards[i], state.allCards[j]] = [state.allCards[j], state.allCards[i]];
    }
    state.currentIndex = 0;
    state.isFlipped = false;
    resetAiTransientState();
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
        state.currentIndex = Math.min(state.currentIndex, nextCards.length - 1);
      } else if (state.currentIndex < nextCards.length - 1) {
        state.currentIndex += 1;
      }
      state.isFlipped = false;
      resetAiTransientState();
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

  function getAiStepIndex() {
    switch (state.ai.step) {
      case "validation_error":
        return 2;
      case "processing":
        return 3;
      case "result":
        return 5;
      case "editing":
        return 6;
      case "saved":
      case "rejected":
        return 7;
      default:
        return 1;
    }
  }

  function renderAiAssistantCard(card) {
    const savedAi = getSavedAiNoteForCard(card);
    const activeStepNum = getAiStepIndex();
    const isProcessing = state.ai.step === "processing";
    const stepsMeta = [
      { n: 1, label: "Input" },
      { n: 2, label: "Validate" },
      { n: 3, label: "Process" },
      { n: 4, label: "Result" },
      { n: 5, label: "Explain" },
      { n: 6, label: "Review" },
      { n: 7, label: "Save" },
    ];

    const stepperHtml = stepsMeta
      .map((s) => {
        let cls = "sf-ai-step";
        if (state.ai.step === "validation_error" && s.n === 2) cls += " is-error";
        else if (s.n < activeStepNum || (state.ai.step === "saved" && s.n === 7)) cls += " is-done";
        else if (s.n === activeStepNum) cls += " is-active";
        return `<span class="${cls}">${s.n}. ${s.label}</span>`;
      })
      .join("");

    let dynamicBodyHtml = "";

    if (isProcessing) {
      dynamicBodyHtml = `
        <div class="sf-ai-processing" role="status" aria-live="polite">
          <span class="sf-ai-spinner" aria-hidden="true"></span>
          <div>
            <strong>AI đang phân tích từ loại, CEFR và ngữ cảnh...</strong>
            <p class="text-caption">Đang tạo 2 câu ví dụ, ghi chú cách dùng và 3 từ đồng nghĩa cho “${escapeHtml(card.word)}”.</p>
          </div>
        </div>
      `;
    } else if (state.ai.step === "rejected") {
      dynamicBodyHtml = `
        <div class="sf-ai-status-box is-rejected" role="status">
          <div>
            <strong>Đã từ chối gợi ý AI</strong>
            <p class="text-caption mt-2">${escapeHtml(
              state.ai.rejectedNotice ||
                `Gợi ý cho thẻ "${card.word}" đã được bỏ qua. Nội dung thẻ gốc vẫn giữ nguyên.`
            )}</p>
          </div>
          <button type="button" class="btn btn-secondary btn-sm" id="sf-ai-retry">
            Tạo gợi ý khác
          </button>
        </div>
      `;
    } else if ((state.ai.step === "result" || state.ai.step === "editing" || state.ai.step === "saved") && state.ai.result) {
      const res = state.ai.result;
      const examplesHtml = res.examples
        .map(
          (ex, idx) => `
          <div class="sf-ai-example-item">
            <div class="sf-ai-example-copy">
              <span class="badge badge-teal">Ví dụ ${idx + 1}</span>
              <p class="text-body">“${escapeHtml(ex)}”</p>
            </div>
            <button
              type="button"
              class="btn btn-secondary btn-sm sf-ai-speak-ex"
              data-ai-ex-idx="${idx}"
              aria-label="Nghe câu ví dụ ${idx + 1}"
            >
              🔊 Nghe
            </button>
          </div>`
        )
        .join("");

      const synonymsHtml = res.synonyms
        .map(
          (syn) => `
          <button
            type="button"
            class="sf-ai-syn-pill"
            data-ai-syn="${escapeHtml(syn.word)}"
            title="Nhấp để nghe phát âm từ đồng nghĩa"
          >
            <strong>${escapeHtml(syn.word)}</strong>
            <span>${escapeHtml(syn.nuance)}</span>
          </button>`
        )
        .join("");

      const editSectionHtml =
        state.ai.step === "editing"
          ? `
          <div class="sf-ai-edit-box">
            <div class="text-caption" style="font-weight:800;color:var(--color-ink);margin-bottom:8px;">
              CHỈNH SỬA TRƯỚC KHI LƯU VÀO THẺ “${escapeHtml(card.word)}”
            </div>
            <div class="form-group" style="margin-bottom:10px;">
              <label class="form-label" for="sf-ai-edit-example">Câu ví dụ sẽ lưu lên mặt sau thẻ *</label>
              <textarea
                id="sf-ai-edit-example"
                class="form-textarea ${state.ai.editError ? "is-invalid" : ""}"
                rows="2"
              >${escapeHtml(state.ai.editExampleDraft)}</textarea>
            </div>
            <div class="form-group" style="margin-bottom:8px;">
              <label class="form-label" for="sf-ai-edit-note">Ghi chú cách dùng (Usage note)</label>
              <textarea
                id="sf-ai-edit-note"
                class="form-textarea"
                rows="2"
              >${escapeHtml(state.ai.editNoteDraft)}</textarea>
            </div>
            ${
              state.ai.editError
                ? `<div class="form-error" role="alert" style="margin-bottom:8px;">${escapeHtml(state.ai.editError)}</div>`
                : ""
            }
            <div class="sf-ai-action-row">
              <button type="button" class="btn btn-primary btn-sm" id="sf-ai-save-edit" ${state.ai.isSavingAi ? "disabled" : ""}>
                ${state.ai.isSavingAi ? "Đang lưu..." : "✓ Lưu chỉnh sửa"}
              </button>
              <button type="button" class="btn btn-ghost btn-sm" id="sf-ai-cancel-edit">
                Quay lại
              </button>
            </div>
          </div>`
          : "";

      const reviewActionsHtml =
        state.ai.step === "saved"
          ? `
          <div class="sf-ai-status-box is-saved" role="status">
            <div>
              <strong>✓ Đã lưu gợi ý AI vào thẻ “${escapeHtml(card.word)}”</strong>
              <p class="text-caption mt-2">Lật mặt sau thẻ Flashcard để xem ngay câu ví dụ &amp; ghi chú AI vừa cập nhật.</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="sf-ai-flip-check">
              Xem mặt sau thẻ ↻
            </button>
          </div>`
          : state.ai.step === "result"
            ? `
          <div class="sf-ai-action-row">
            <button type="button" class="btn btn-primary btn-sm" id="sf-ai-accept" ${state.ai.isSavingAi ? "disabled" : ""}>
              ${state.ai.isSavingAi ? "Đang lưu..." : "✓ Chấp nhận & Lưu"}
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="sf-ai-edit">
              ✎ Chỉnh sửa trước khi lưu
            </button>
            <button type="button" class="btn btn-danger-soft btn-sm" id="sf-ai-reject">
              ✕ Từ chối
            </button>
          </div>`
            : "";

      dynamicBodyHtml = `
        <div class="sf-ai-result-wrap">
          <div class="sf-ai-block">
            <div class="sf-ai-block-title">
              <span>2 CÂU VÍ DỤ THEO NGỮ CẢNH (${escapeHtml(res.contextLabel.toUpperCase())})</span>
              <span class="badge badge-info">CEFR ${escapeHtml(res.cefr)} · ${escapeHtml(res.posVi)}</span>
            </div>
            <div class="sf-ai-examples-list">
              ${examplesHtml}
            </div>
          </div>

          <div class="sf-ai-block sf-ai-usage-box">
            <div class="sf-ai-block-title"><span>CÁCH DÙNG (USAGE NOTE)</span></div>
            <p class="text-body">${escapeHtml(res.usageNote)}</p>
          </div>

          <div class="sf-ai-block">
            <div class="sf-ai-block-title">
              <span>3 TỪ ĐỒNG NGHĨA GỢI Ý (SYNONYMS — NHẤP ĐỂ NGHE)</span>
            </div>
            <div class="sf-ai-syn-grid">
              ${synonymsHtml}
            </div>
          </div>

          <div class="sf-ai-explanation">
            <div class="sf-ai-block-title">
              <span>GIẢI THÍCH GỢI Ý CỦA AI (EXPLANATION)</span>
            </div>
            <ul class="sf-ai-exp-list">
              ${res.explanation.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
            </ul>
          </div>

          ${editSectionHtml}
          ${reviewActionsHtml}
        </div>
      `;
    }

    const savedSummaryHtml =
      savedAi && state.ai.step !== "saved" && !isProcessing
        ? `
        <div class="sf-ai-saved-banner">
          <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;">
            <span class="badge badge-success">✓ Đã lưu ghi chú AI${savedAi.contextLabel ? ` (${escapeHtml(savedAi.contextLabel)})` : ""}</span>
            <span class="text-caption">Đồng bộ tự động với mặt sau thẻ</span>
          </div>
          ${
            savedAi.usageNote
              ? `<p class="text-caption mt-2" style="color:var(--color-text-secondary);">${escapeHtml(savedAi.usageNote)}</p>`
              : ""
          }
        </div>`
        : "";

    return `
      <section class="card sf-ai-card" aria-labelledby="sf-ai-title">
        <div class="sf-ai-header">
          <div>
            <div class="flex items-center gap-2" style="flex-wrap:wrap;">
              <span class="badge sf-ai-badge">AI-1 · RULE-BASED</span>
              <span class="text-caption">Từ hiện tại: <strong>${escapeHtml(card.word)}</strong></span>
            </div>
            <h2 class="card-title mt-2" id="sf-ai-title">AI-1 · Trợ lý từ vựng theo ngữ cảnh</h2>
          </div>
        </div>

        <div class="sf-ai-stepper" aria-label="Tiến trình 7 bước AI">
          ${stepperHtml}
        </div>

        <!-- Step 1: Input & Step 2: Validation -->
        <div class="sf-ai-input-panel">
          <div class="sf-ai-field-row">
            <span class="form-label" style="margin-bottom:6px;">1. Chọn ngữ cảnh sử dụng:</span>
            <div class="chip-group" id="sf-ai-context-group" role="group" aria-label="Chọn ngữ cảnh AI">
              <button type="button" class="chip ${state.ai.context === "communication" ? "active" : ""}" data-ai-ctx="communication" ${isProcessing ? "disabled" : ""}>
                Giao tiếp
              </button>
              <button type="button" class="chip ${state.ai.context === "academic" ? "active" : ""}" data-ai-ctx="academic" ${isProcessing ? "disabled" : ""}>
                Học thuật
              </button>
              <button type="button" class="chip ${state.ai.context === "work" ? "active" : ""}" data-ai-ctx="work" ${isProcessing ? "disabled" : ""}>
                Công việc
              </button>
            </div>
          </div>

          <div class="sf-ai-situation-row">
            <div class="sf-ai-input-col">
              <label class="form-label" for="sf-ai-situation">Tình huống tùy chọn (tùy chỉnh ví dụ theo mục tiêu học)</label>
              <input
                type="text"
                id="sf-ai-situation"
                class="form-control ${state.ai.validationError ? "is-invalid" : ""}"
                value="${escapeHtml(state.ai.situation)}"
                placeholder="VD: phỏng vấn thực tập, thuyết trình nhóm, viết bài IELTS..."
                ${isProcessing ? "disabled" : ""}
              />
              ${
                state.ai.validationError
                  ? `<div class="form-error" id="sf-ai-situation-err" role="alert">${escapeHtml(state.ai.validationError)}</div>`
                  : `<div class="text-caption mt-2">Để trống nếu muốn AI gợi ý chuẩn theo ngữ cảnh đã chọn (tối thiểu 3 ký tự chữ/số nếu nhập).</div>`
              }
            </div>

            <button
              type="button"
              class="btn btn-primary sf-ai-run-btn"
              id="sf-ai-generate"
              ${isProcessing ? "disabled" : ""}
            >
              ${isProcessing ? "Đang phân tích..." : "✨ Phân tích & Gợi ý AI"}
            </button>
          </div>
        </div>

        ${savedSummaryHtml}
        ${dynamicBodyHtml}
      </section>
    `;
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
      ensureAiSyncedToCard(null);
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
      ensureAiSyncedToCard(card);
      const setMeta = getSetInfo(card.setId);
      const defaultRate = getDefaultSpeechRate();
      const pos = card.partOfSpeech || "vocab";
      const savedAi = getSavedAiNoteForCard(card);
      const tipText =
        savedAi?.usageNote ||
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

                <!-- Back Face (Meaning, Context Example & Spaced Repetition / AI Tip) -->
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
                        <span class="text-caption" style="font-weight:800;color:var(--color-primary);">
                          ${savedAi ? "CÂU VÍ DỤ NGỮ CẢNH (ĐÃ CẬP NHẬT AI)" : "CÂU VÍ DỤ NGỮ CẢNH"}
                        </span>
                        <button type="button" class="btn btn-ghost btn-sm" id="sf-btn-speak-example" style="min-height:28px;padding:0 8px;">
                          🔊 Nghe câu
                        </button>
                      </div>
                      <p class="text-body" style="font-weight:600;">“${escapeHtml(card.example)}”</p>
                    </div>

                    <div class="sf-tip-card">
                      <span class="text-caption" style="font-weight:800;color:var(--color-accent-hover);">
                        ${savedAi?.usageNote ? "GHI CHÚ NGỮ CẢNH AI ĐÃ LƯU" : "MẸO GHI NHỚ (SPACED REPETITION)"}
                      </span>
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

            <!-- AI-1 Contextual Vocabulary Assistant (7-step flow) -->
            ${renderAiAssistantCard(card)}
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
      resetAiTransientState();
      renderWorkspace();
    });

    document.getElementById("sf-status-filters")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-filter]");
      if (!btn) return;
      state.filterStatus = btn.dataset.filter || "ALL";
      state.currentIndex = 0;
      state.isFlipped = false;
      resetAiTransientState();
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
      resetAiTransientState();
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
        resetAiTransientState();
        renderWorkspace();
      }
    });

    document.getElementById("sf-btn-next")?.addEventListener("click", () => {
      if (state.currentIndex < filtered.length - 1) {
        state.currentIndex += 1;
        state.isFlipped = false;
        resetAiTransientState();
        renderWorkspace();
      }
    });

    document.getElementById("sf-deck-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-deck-idx]");
      if (!btn) return;
      state.currentIndex = Number(btn.dataset.deckIdx) || 0;
      state.isFlipped = false;
      resetAiTransientState();
      renderWorkspace();
    });

    // Bind AI-1 Assistant Controls (7-step flow)
    document.getElementById("sf-ai-context-group")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-ai-ctx]");
      if (!btn || state.ai.step === "processing") return;
      state.ai.context = btn.dataset.aiCtx || "communication";
      state.ai.validationError = "";
      renderWorkspace();
    });

    const situationEl = document.getElementById("sf-ai-situation");
    if (situationEl) {
      situationEl.addEventListener("input", (e) => {
        state.ai.situation = e.target.value;
        if (state.ai.validationError) {
          state.ai.validationError = "";
          situationEl.classList.remove("is-invalid");
          const errEl = document.getElementById("sf-ai-situation-err");
          if (errEl) errEl.textContent = "";
        }
      });
      situationEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          runAiAssistant(activeCard);
        }
      });
    }

    document.getElementById("sf-ai-generate")?.addEventListener("click", () => {
      runAiAssistant(activeCard);
    });

    document.getElementById("sf-ai-retry")?.addEventListener("click", () => {
      state.ai.step = "input";
      state.ai.rejectedNotice = "";
      renderWorkspace();
    });

    root.querySelectorAll(".sf-ai-speak-ex[data-ai-ex-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.aiExIdx);
        const sentence = state.ai.result?.examples?.[idx];
        if (sentence) speakEnglish(sentence, getDefaultSpeechRate());
      });
    });

    root.querySelectorAll(".sf-ai-syn-pill[data-ai-syn]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const word = btn.dataset.aiSyn;
        if (word) speakEnglish(word, getDefaultSpeechRate());
      });
    });

    document.getElementById("sf-ai-accept")?.addEventListener("click", () => {
      const res = state.ai.result;
      if (!res) return;
      saveAiSuggestionToCard(
        activeCard,
        res.examples[0] || activeCard.example,
        res.usageNote,
        res.synonyms,
        res.contextLabel
      );
    });

    document.getElementById("sf-ai-edit")?.addEventListener("click", () => {
      const res = state.ai.result;
      if (!res) return;
      state.ai.editExampleDraft = res.examples[0] || "";
      state.ai.editNoteDraft = res.usageNote || "";
      state.ai.editError = "";
      state.ai.step = "editing";
      renderWorkspace();
      document.getElementById("sf-ai-edit-example")?.focus();
    });

    document.getElementById("sf-ai-edit-example")?.addEventListener("input", (e) => {
      state.ai.editExampleDraft = e.target.value;
    });

    document.getElementById("sf-ai-edit-note")?.addEventListener("input", (e) => {
      state.ai.editNoteDraft = e.target.value;
    });

    document.getElementById("sf-ai-cancel-edit")?.addEventListener("click", () => {
      state.ai.editError = "";
      state.ai.step = "result";
      renderWorkspace();
    });

    document.getElementById("sf-ai-save-edit")?.addEventListener("click", () => {
      const res = state.ai.result;
      if (!res) return;
      const exTrim = String(state.ai.editExampleDraft || "").trim();
      const noteTrim = String(state.ai.editNoteDraft || "").trim();
      if (exTrim.length < 5) {
        state.ai.editError = "Câu ví dụ chỉnh sửa cần có ít nhất 5 ký tự trước khi lưu.";
        renderWorkspace();
        document.getElementById("sf-ai-edit-example")?.focus();
        return;
      }
      saveAiSuggestionToCard(
        activeCard,
        exTrim,
        noteTrim || res.usageNote,
        res.synonyms,
        res.contextLabel
      );
    });

    document.getElementById("sf-ai-reject")?.addEventListener("click", () => {
      state.ai.result = null;
      state.ai.step = "rejected";
      state.ai.rejectedNotice = `Đã bỏ qua gợi ý AI cho từ "${activeCard.word}". Nội dung thẻ gốc vẫn giữ nguyên.`;
      showToast(`Đã từ chối gợi ý AI — giữ nguyên thẻ "${activeCard.word}".`, "success");
      renderWorkspace();
    });

    document.getElementById("sf-ai-flip-check")?.addEventListener("click", () => {
      if (!state.isFlipped) {
        flipCurrentCard();
      }
      document.getElementById("sf-flashcard-3d")?.scrollIntoView({ behavior: "smooth", block: "center" });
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
        resetAiTransientState();
        renderWorkspace();
      }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      if (state.currentIndex < filtered.length - 1) {
        state.currentIndex += 1;
        state.isFlipped = false;
        resetAiTransientState();
        renderWorkspace();
      }
    }
  });

  window.addEventListener("storage", (e) => {
    if (e.key === SETTINGS_KEY || e.key === AI_NOTES_STORAGE_KEY) {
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
      const savedAiNotes = loadSavedAiNotes();
      state.allCards = (Array.isArray(flashcards) ? flashcards : []).map((card) => {
        const saved = savedAiNotes[String(card.id)];
        if (!saved) return card;
        return {
          ...card,
          example: saved.example || card.example,
          aiNote: saved.usageNote || card.aiNote,
          aiSynonyms: saved.synonyms || card.aiSynonyms,
          aiContext: saved.contextLabel || card.aiContext,
        };
      });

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
