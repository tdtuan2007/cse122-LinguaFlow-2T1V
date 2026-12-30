import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderEmpty,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell, getInitials } from "./layout.js";

const RUBRIC_CRITERIA = [
  { label: "Bố cục rõ ràng, đủ ý chính", note: "Bố cục rõ ràng, trình bày đủ các ý chính theo yêu cầu." },
  { label: "Từ vựng đúng chủ đề", note: "Sử dụng từ vựng phù hợp với chủ đề và cấp độ CEFR." },
  { label: "Phát âm & ngữ điệu tốt", note: "Phát âm rõ ràng, ngữ điệu tự nhiên và dễ nghe." },
  { label: "Cần chú ý âm cuối /s/, /ed/", note: "Cần chú ý phát âm rõ hơn các âm cuối /s/ và /ed/." },
  { label: "Cần mở rộng thêm ví dụ", note: "Nên bổ sung thêm 2–3 câu ví dụ thực tế để bài thuyết phục hơn." },
];

const AI_KEYWORD_PACKS = {
  intro: {
    label: "Giới thiệu bản thân",
    keywords: ["name", "student", "family", "live", "study", "english", "practice", "improve", "hobby", "university", "semester", "future"],
  },
  dreamjob: {
    label: "Công việc mơ ước",
    keywords: ["dream job", "frontend", "developer", "engineer", "artificial intelligence", "company", "enterprise", "technology", "skills", "english", "communication", "collaborate", "python", "javascript", "future"],
  },
  hotel: {
    label: "Đặt phòng khách sạn",
    keywords: ["reserve", "book", "room", "double room", "nights", "balcony", "breakfast", "checking in", "checking out", "rate", "shuttle", "service"],
  },
  email: {
    label: "Email ứng tuyển / thực tập",
    keywords: ["internship", "apply", "position", "skills", "experience", "resume", "sincerely", "company", "team"],
  },
  general: {
    label: "Học thuật chung",
    keywords: ["english", "practice", "improve", "learn", "goal", "experience", "important", "because", "example", "communication"],
  },
};

const sessionUser = requireRole(["teacher", "admin"]);

if (sessionUser) {
  const SETTINGS_KEY = "linguaflow_settings";
  let activeUtterance = null;
  let activeAudio = null;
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

  function pickEnglishVoice(preferredGender = "any") {
    if (!("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    if (voices.length === 0) return null;

    // Prefer natural-sounding English voices first, then local en-US voices
    const naturalEn = voices.filter(
      (v) => /^en[-_](US|GB)/i.test(v.lang) && /natural|google|aria|jenny|guy|andrew|emma/i.test(v.name)
    );
    const localEn = voices.filter((v) => v.localService && /^en/i.test(v.lang));
    const allEn = voices.filter((v) => /^en/i.test(v.lang));
    const pool = naturalEn.length > 0 ? naturalEn : localEn.length > 0 ? localEn : allEn;

    if (preferredGender === "female") {
      const fem = pool.find((v) => /aria|jenny|emma|google us english|zira|samantha|hazel|susan|female/i.test(v.name));
      if (fem) return fem;
    } else if (preferredGender === "male") {
      const male = pool.find((v) => /guy|andrew|brian|google uk english male|david|mark|george|alex|daniel|male/i.test(v.name));
      if (male) return male;
    }

    return (
      naturalEn[0] ||
      voices.find((v) => v.localService && /^en[-_]US$/i.test(v.lang)) ||
      voices.find((v) => v.localService && /^en/i.test(v.lang)) ||
      voices.find((v) => /^en[-_]US$/i.test(v.lang)) ||
      voices.find((v) => /^en/i.test(v.lang)) ||
      null
    );
  }

  function estimateSpeechSeconds(text = "", rate = 1.0) {
    const words = String(text).trim().split(/\s+/).filter(Boolean).length;
    const baseSec = Math.max(6, Math.round(words / 2.45));
    return Math.max(4, Math.round(baseSec / Math.max(0.5, rate)));
  }

  function formatMmSs(totalSec) {
    const s = Math.max(0, Math.round(totalSec));
    const mm = String(Math.floor(s / 60)).padStart(2, "0");
    const ss = String(s % 60).padStart(2, "0");
    return `${mm}:${ss}`;
  }

  function hasVietnameseChars(text = "") {
    return /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(text);
  }

  function getSpeakingProfile(sub, stu, asg) {
    const rawContent = String(sub.content || "").trim();
    const stuName = String(stu?.name || "").toLowerCase();
    const hint = `${rawContent} ${sub.audioUrl || ""} ${asg?.title || ""}`.toLowerCase();
    const isFemale = /thi |chau|linh|lan|mai|hoa|anh|huong|ngoc|trang/i.test(stuName);

    // If student submitted genuine English transcript text, speak it directly
    if (rawContent.length >= 25 && !hasVietnameseChars(rawContent)) {
      return {
        script: rawContent,
        gender: isFemale ? "female" : "male",
        pitch: isFemale ? 1.1 : 0.98,
      };
    }

    if (hint.includes("frontend")) {
      return {
        script:
          "Hello teacher. My dream job is to become a frontend developer at an international technology company. I love turning clean UI designs into fast, interactive web applications that help people learn every day. To reach this goal, I practice JavaScript and English communication every week.",
        gender: "male",
        pitch: 0.94,
      };
    }

    if (hint.includes("kỹ sư ai") || hint.includes("ai engineer") || hint.includes("doanh nghiệp quốc tế")) {
      return {
        script:
          "Good morning everyone. In the future, I hope to work as an artificial intelligence engineer in a global enterprise. AI is transforming healthcare, education, and software development. I am currently improving my Python, data analysis, and technical English so I can collaborate with teams worldwide.",
        gender: "male",
        pitch: 1.05,
      };
    }

    if (hint.includes("khách sạn") || hint.includes("hotel") || hint.includes("đặt phòng")) {
      return {
        script:
          "Good afternoon. I would like to reserve a double room with a balcony for two nights, checking in this Friday and checking out on Sunday morning. Could you please tell me if breakfast and airport shuttle service are included in the room rate? Thank you very much.",
        gender: "female",
        pitch: 1.12,
      };
    }

    return {
      script: `Hello teacher, my name is ${stu?.name || "a student"}. Today I am presenting my English speaking submission for ${asg?.title || "this assignment"}. I focused on clear pronunciation, natural intonation, and accurate vocabulary.`,
      gender: isFemale ? "female" : "male",
      pitch: isFemale ? 1.1 : 0.98,
    };
  }

  if ("speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", pickEnglishVoice);
  }

  const params = new URLSearchParams(window.location.search);
  const initialSubmissionId = params.get("submissionId");
  const initialAssignmentId = params.get("assignmentId");

  const state = {
    submissions: [],
    users: [],
    assignments: [],
    selectedSubId: initialSubmissionId,
    filterStatus: "ALL", // "ALL" | "pending" | "graded"
    filterAssignmentId: initialAssignmentId || "ALL",
    searchQuery: "",
    isPlayingAudio: false,
    audioTimer: null,
    audioProgress: 0,
    ai: {
      subId: null,
      phase: "idle", // "idle" | "processing" | "result" | "error" | "accepted" | "rejected"
      focus: "balanced", // "balanced" | "vocabulary" | "grammar"
      result: null,
      errorMessage: "",
      timerId: null,
    },
  };

  function resetAiState(subId = null) {
    if (state.ai.timerId) {
      clearTimeout(state.ai.timerId);
      state.ai.timerId = null;
    }
    state.ai.subId = subId;
    state.ai.phase = "idle";
    state.ai.result = null;
    state.ai.errorMessage = "";
  }

  function detectTopicPack(asg, text) {
    const hay = `${asg?.title || ""} ${text || ""}`.toLowerCase();
    if (hay.includes("khách sạn") || hay.includes("hotel") || hay.includes("đặt phòng") || hay.includes("reserve")) {
      return AI_KEYWORD_PACKS.hotel;
    }
    if (hay.includes("công việc") || hay.includes("dream job") || hay.includes("frontend") || hay.includes("kỹ sư ai") || hay.includes("developer")) {
      return AI_KEYWORD_PACKS.dreamjob;
    }
    if (hay.includes("thực tập") || hay.includes("email") || hay.includes("ứng tuyển") || hay.includes("internship")) {
      return AI_KEYWORD_PACKS.email;
    }
    if (hay.includes("giới thiệu") || hay.includes("bản thân") || hay.includes("my name is")) {
      return AI_KEYWORD_PACKS.intro;
    }
    return AI_KEYWORD_PACKS.general;
  }

  function analyzeSubmissionWithAI(sub, stu, asg, isSpeaking, speakingProfile, focus = "balanced") {
    const analyzedText = String(isSpeaking ? speakingProfile?.script || "" : sub.content || "").trim();
    const words = analyzedText.split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    if (wordCount < 5) {
      return {
        ok: false,
        errorMessage: "Nội dung bài nộp quá ngắn (dưới 5 từ) để phân tích tự động. Bạn có thể chuyển sang chấm thủ công bên dưới.",
      };
    }

    const sentences = analyzedText
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const sentenceCount = Math.max(1, sentences.length);
    const lowerText = analyzedText.toLowerCase();

    // 1. Length evaluation (max 3.0)
    const targetWords = isSpeaking ? 40 : (asg?.title || "").includes("120") ? 80 : 50;
    let lengthScore = 3.0;
    let lengthLabel = "Đạt yêu cầu độ dài";
    if (wordCount < Math.round(targetWords * 0.35)) {
      lengthScore = 1.5;
      lengthLabel = `Hơi ngắn (${wordCount} từ, nên mở rộng thêm)`;
    } else if (wordCount < Math.round(targetWords * 0.75)) {
      lengthScore = 2.25;
      lengthLabel = `Khá gọn (${wordCount} từ, có thể phát triển thêm ý)`;
    } else {
      lengthScore = 3.0;
      lengthLabel = `Độ dài tốt (${wordCount} từ · ${sentenceCount} câu)`;
    }

    // 2. Topic keywords evaluation (max 3.5)
    const pack = detectTopicPack(asg, analyzedText);
    const matchedKeywords = pack.keywords.filter((kw) => lowerText.includes(kw));
    const missingKeywords = pack.keywords.filter((kw) => !lowerText.includes(kw)).slice(0, 4);
    const kwRatio = Math.min(1, matchedKeywords.length / 4);
    const keywordScore = Number((1.5 + kwRatio * 2.0).toFixed(2));

    // 3. Common grammar & expression checks (max 3.5)
    const issues = [];
    if (/\bi\b/.test(analyzedText)) {
      issues.push("Đại từ ngôi thứ nhất 'i' cần viết hoa thành 'I'.");
    }
    const missingApos = analyzedText.match(/\b(dont|cant|wont|doesnt|didnt|im|ive)\b/gi);
    if (missingApos) {
      issues.push(`Thiếu dấu nháy rút gọn ở từ: ${[...new Set(missingApos)].join(", ")} (VD: don't, I'm).`);
    }
    const dupWord = analyzedText.match(/\b([a-z]{2,})\s+\1\b/i);
    if (dupWord) {
      issues.push(`Lặp từ liên tiếp "${dupWord[0]}" — cần lược bỏ từ trùng.`);
    }
    if (/\b(listening|speaking|reading|writing)\s+skill\b/i.test(analyzedText)) {
      issues.push("Cụm danh từ 'listening/speaking skill' nên dùng dạng số nhiều 'skills' cho tự nhiên hơn.");
    }
    if (/\b(he|she|it)\s+(go|have|want|like|live|work)\b/i.test(analyzedText)) {
      issues.push("Kiểm tra lại hòa hợp chủ ngữ – động từ ngôi thứ 3 số ít (thêm -s/-es).");
    }
    if (/\b(becuase|alot|recieve|seperate|definately|langauge|englsih)\b/i.test(analyzedText)) {
      issues.push("Phát hiện lỗi chính tả tiếng Anh phổ biến, cần rà soát lại mặt chữ.");
    }
    if (!/[.!?]$/.test(analyzedText)) {
      issues.push("Câu cuối chưa có dấu câu kết thúc (., ! hoặc ?).");
    }
    if (/^[a-z]/.test(analyzedText)) {
      issues.push("Chữ cái mở đầu đoạn chưa viết hoa.");
    }
    if (sentenceCount <= 2 && wordCount < 30) {
      issues.push("Số lượng câu còn ít — nên bổ sung thêm 2–3 câu ví dụ hoặc giải thích để bài thuyết phục hơn.");
    }
    if (isSpeaking && issues.length === 0) {
      issues.push("Bài nói rõ ý; chú ý phát âm rõ âm cuối /s/, /ed/ và ngắt nhịp tự nhiên ở dấu câu.");
    }

    const penaltyCount = isSpeaking && issues.length === 1 && issues[0].startsWith("Bài nói rõ ý")
      ? 0
      : Math.min(3, issues.length);
    const grammarScore = Number(Math.max(1.5, 3.5 - penaltyCount * 0.55).toFixed(2));

    // Apply teacher focus weighting
    let rawTotal = lengthScore + keywordScore + grammarScore;
    if (focus === "vocabulary") {
      rawTotal = lengthScore * 0.85 + keywordScore * 1.18 + grammarScore * 0.95;
    } else if (focus === "grammar") {
      rawTotal = lengthScore * 0.85 + keywordScore * 0.92 + grammarScore * 1.2;
    }
    const clamped = Math.max(4.0, Math.min(9.5, rawTotal));
    const suggestedScore = Math.round(clamped * 2) / 2;

    const focusLabel =
      focus === "vocabulary"
        ? "Ưu tiên Từ vựng & Chủ đề"
        : focus === "grammar"
          ? "Ưu tiên Ngữ pháp & Lỗi diễn đạt"
          : "Đánh giá toàn diện";

    const explanation =
      `Chế độ "${focusLabel}" chấm trên 3 tiêu chí: ` +
      `Độ dài (${lengthScore.toFixed(1)}/3.0 — ${wordCount} từ, ${sentenceCount} câu), ` +
      `Từ khóa chủ đề "${pack.label}" (${keywordScore.toFixed(1)}/3.5 — khớp ${matchedKeywords.length} từ khóa), ` +
      `Ngữ pháp & Diễn đạt (${grammarScore.toFixed(1)}/3.5 — ${penaltyCount} lỗi cần sửa) ` +
      `→ Đề xuất tham khảo ${suggestedScore.toFixed(1)}/10.`;

    const feedbackParts = [];
    if (matchedKeywords.length >= 3) {
      feedbackParts.push(`Từ vựng bám sát chủ đề ${pack.label.toLowerCase()}, bố cục mạch lạc.`);
    } else {
      feedbackParts.push(`Nội dung đúng hướng chủ đề ${pack.label.toLowerCase()}.`);
    }
    if (wordCount < Math.round(targetWords * 0.75)) {
      feedbackParts.push(`Bài viết hiện khoảng ${wordCount} từ, nên mở rộng thêm 2–3 câu ví dụ cụ thể.`);
    }
    if (issues.length > 0) {
      feedbackParts.push(issues[0]);
    } else if (isSpeaking) {
      feedbackParts.push("Phát âm rõ ràng, ngữ điệu tự nhiên và dễ nghe.");
    } else {
      feedbackParts.push("Ngữ pháp cơ bản chính xác, diễn đạt rõ ý.");
    }

    return {
      ok: true,
      score: suggestedScore,
      lengthScore: Number(lengthScore.toFixed(1)),
      keywordScore: Number(keywordScore.toFixed(1)),
      grammarScore: Number(grammarScore.toFixed(1)),
      wordCount,
      sentenceCount,
      packLabel: pack.label,
      lengthLabel,
      matchedKeywords,
      missingKeywords,
      issues,
      explanation,
      suggestedFeedback: feedbackParts.join(" "),
    };
  }

  renderAppShell({
    role: "teacher",
    activePage: "teacher-grading",
    pageTitle: "Chấm bài & Nhận xét",
    pageSubtitle: "Chấm điểm bài nói, bài viết và gửi nhận xét cho sinh viên",
    searchPlaceholder: "Tìm bài nộp theo tên SV hoặc tên bài tập...",
    showSearch: true,
    onSearch: (val) => {
      state.searchQuery = val.trim().toLowerCase();
      renderQueue();
    },
  });

  const root = document.getElementById("teacher-grading-root");

  async function loadData() {
    renderLoading(root);
    try {
      const [submissions, users, assignments] = await Promise.all([
        api.getAll("submissions"),
        api.getAll("users"),
        api.getAll("assignments"),
      ]);

      state.submissions = submissions;
      state.users = users;
      state.assignments = assignments;

      if (!state.selectedSubId || !submissions.some((s) => String(s.id) === String(state.selectedSubId))) {
        const firstPending = submissions.find((s) => s.status === "pending") || submissions[0];
        state.selectedSubId = firstPending ? firstPending.id : null;
      }

      renderPage();
    } catch {
      renderError(root, loadData);
    }
  }

  function getStudent(id) {
    return state.users.find((u) => String(u.id) === String(id)) || { name: `SV #${id}`, level: "B1", email: "" };
  }

  function getAssignment(id) {
    return (
      state.assignments.find((a) => String(a.id) === String(id)) || {
        title: `Bài tập #${id}`,
        type: "writing",
        level: "B1",
      }
    );
  }

  function stopAudioSimulation() {
    if (state.audioTimer) {
      clearInterval(state.audioTimer);
      state.audioTimer = null;
    }
    if (speakTimer) {
      clearTimeout(speakTimer);
      speakTimer = null;
    }
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch {
        // Ignore audio reset error
      }
      activeAudio = null;
    }
    activeUtterance = null;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    state.isPlayingAudio = false;
  }

  function resolveAudioSrc(audioUrl = "") {
    const clean = String(audioUrl || "").trim();
    if (!clean) return "";
    if (/^(https?:|data:|blob:|\/|\.\.\/)/i.test(clean)) return clean;
    return `../${clean}`;
  }

  function renderPage() {
    stopAudioSimulation();
    const total = state.submissions.length;
    const pendingList = state.submissions.filter((s) => s.status === "pending");
    const gradedList = state.submissions.filter((s) => s.status === "graded");
    const avgGraded =
      gradedList.length > 0
        ? (
            gradedList.reduce((sum, s) => sum + (Number(s.score) || 0), 0) / gradedList.length
          ).toFixed(1)
        : "0.0";

    root.innerHTML = `
      <!-- Hero Banner -->
      <section class="hero-banner">
        <div>
          <h1 class="text-h2" style="color:#ffffff;">
            Chấm bài Nói / Viết &amp; Gửi Nhận xét
          </h1>
          <p>
            Xem bài viết và nghe bản ghi âm của sinh viên, đánh giá nhanh theo tiêu chí, chấm điểm thang 10 và gửi nhận xét chi tiết.
          </p>
        </div>
      </section>

      <!-- 4 KPI Cards -->
      <section class="kpi-grid" aria-label="Thống kê chấm bài">
        <article class="kpi-card">
          <div>
            <div class="kpi-label">Tổng bài nộp</div>
            <div class="kpi-value" style="color:var(--color-primary);white-space:nowrap;">${total} bài</div>
            <div class="kpi-meta">Từ toàn bộ sinh viên trong lớp</div>
          </div>
          <span class="kpi-icon" aria-hidden="true">📥</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Đang chờ chấm</div>
            <div class="kpi-value" style="color:var(--color-accent-hover);white-space:nowrap;">${pendingList.length} bài</div>
            <div class="kpi-meta">Cần chấm điểm &amp; gửi nhận xét</div>
          </div>
          <span class="kpi-icon amber" aria-hidden="true">⏳</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Đã hoàn tất chấm</div>
            <div class="kpi-value" style="color:var(--color-success);white-space:nowrap;">${gradedList.length} bài</div>
            <div class="kpi-meta">Sinh viên đã nhận được phản hồi</div>
          </div>
          <span class="kpi-icon success" aria-hidden="true">✓</span>
        </article>

        <article class="kpi-card">
          <div>
            <div class="kpi-label">Điểm trung bình đã chấm</div>
            <div class="kpi-value" style="color:var(--color-info);white-space:nowrap;">${avgGraded} / 10</div>
            <div class="kpi-meta">Tính trên ${gradedList.length} bài đã công bố</div>
          </div>
          <span class="kpi-icon info" aria-hidden="true">⭐</span>
        </article>
      </section>

      <!-- 2-Column Grading Workspace -->
      <div class="bento-grid" style="grid-template-columns:minmax(0,0.9fr) minmax(0,1.4fr);align-items:start;">
        <!-- LEFT: Submissions Queue -->
        <section class="card" aria-label="Hàng đợi bài nộp">
          <div class="card-header" style="flex-wrap:wrap;">
            <div>
              <h2 class="card-title">Hàng đợi bài nộp</h2>
              <p class="text-caption">Chọn 1 bài để xem chi tiết và chấm điểm</p>
            </div>
          </div>

          <div class="filter-bar" style="flex-direction:column;align-items:stretch;gap:10px;">
            <div class="chip-group" id="gr-status-chips">
              <button type="button" class="chip ${state.filterStatus === "ALL" ? "active" : ""}" data-status="ALL">Tất cả (${total})</button>
              <button type="button" class="chip ${state.filterStatus === "pending" ? "active" : ""}" data-status="pending">Chờ chấm (${pendingList.length})</button>
              <button type="button" class="chip ${state.filterStatus === "graded" ? "active" : ""}" data-status="graded">Đã chấm (${gradedList.length})</button>
            </div>

            <select
              id="gr-asg-filter"
              class="form-select"
              aria-label="Lọc theo bài tập"
              style="min-height:36px;padding:6px 12px;font-size:13px;"
            >
              <option value="ALL">Tất cả bài tập (${state.assignments.length})</option>
              ${state.assignments
                .map(
                  (a) =>
                    `<option value="${a.id}" ${String(state.filterAssignmentId) === String(a.id) ? "selected" : ""}>${escapeHtml(a.title)}</option>`
                )
                .join("")}
            </select>
          </div>

          <div id="grading-queue-list"></div>
        </section>

        <!-- RIGHT: Grading Detail Panel -->
        <section class="card" aria-label="Khung chấm điểm chi tiết">
          <div id="grading-detail-root"></div>
        </section>
      </div>
    `;

    bindTopEvents();
    renderQueue();
    renderDetail();
  }

  function bindTopEvents() {
    document.getElementById("btn-jump-pending")?.addEventListener("click", () => {
      state.filterStatus = "pending";
      const firstPending = state.submissions.find((s) => s.status === "pending");
      if (firstPending) state.selectedSubId = firstPending.id;
      renderPage();
    });

    document.querySelectorAll("#gr-status-chips .chip").forEach((chip) => {
      chip.addEventListener("click", () => {
        state.filterStatus = chip.getAttribute("data-status") || "ALL";
        document
          .querySelectorAll("#gr-status-chips .chip")
          .forEach((c) => c.classList.toggle("active", c === chip));
        renderQueue();
      });
    });

    document.getElementById("gr-asg-filter")?.addEventListener("change", (e) => {
      state.filterAssignmentId = e.target.value;
      renderQueue();
    });
  }

  function renderQueue() {
    const container = document.getElementById("grading-queue-list");
    if (!container) return;

    const filtered = state.submissions.filter((s) => {
      if (state.filterStatus !== "ALL" && s.status !== state.filterStatus) return false;
      if (state.filterAssignmentId !== "ALL" && String(s.assignmentId) !== String(state.filterAssignmentId)) {
        return false;
      }
      if (state.searchQuery) {
        const stu = getStudent(s.studentId);
        const asg = getAssignment(s.assignmentId);
        const hay = `${stu.name} ${stu.email} ${asg.title} ${asg.type}`.toLowerCase();
        if (!hay.includes(state.searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      renderEmpty(
        container,
        `Không có bài nộp nào khớp bộ lọc hiện tại.
         <div style="margin-top:12px;">
           <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-gr-filters">Xóa bộ lọc</button>
         </div>`
      );
      document.getElementById("btn-reset-gr-filters")?.addEventListener("click", () => {
        state.filterStatus = "ALL";
        state.filterAssignmentId = "ALL";
        state.searchQuery = "";
        const gSearch = document.getElementById("lf-global-search");
        if (gSearch) gSearch.value = "";
        renderPage();
      });
      return;
    }

    container.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${filtered
          .map((sub) => {
            const stu = getStudent(sub.studentId);
            const asg = getAssignment(sub.assignmentId);
            const isSelected = String(sub.id) === String(state.selectedSubId);
            const isPending = sub.status === "pending";
            return `
              <article
                data-select-sub="${sub.id}"
                style="padding:14px;border-radius:var(--radius-md);cursor:pointer;background:${
                  isSelected ? "var(--color-primary-bg)" : "var(--color-surface-subtle)"
                };border:${
                  isSelected ? "2px solid var(--color-primary)" : "1px solid var(--color-border)"
                };"
              >
                <div class="flex items-center justify-between gap-2 mb-1">
                  <div class="flex items-center gap-2">
                    <span class="avatar-circle" style="width:28px;height:28px;font-size:11px;">${getInitials(stu.name)}</span>
                    <strong style="font-size:14px;color:var(--color-ink);">${escapeHtml(stu.name)}</strong>
                  </div>
                  ${
                    isPending
                      ? `<span class="badge badge-amber" style="white-space:nowrap;">Chờ chấm</span>`
                      : `<span class="badge badge-success" style="white-space:nowrap;">${Number(sub.score).toFixed(1)} / 10</span>`
                  }
                </div>
                <div style="font-size:12.5px;color:var(--color-text-secondary);margin-bottom:4px;">
                  ${escapeHtml(asg.title)}
                </div>
                <div style="font-size:11.5px;color:var(--color-text-muted);">
                  ${asg.type === "speaking" ? "🎙 Speaking" : "✍ Writing"} · ${escapeHtml(asg.level)} · Nộp ${formatDateTime(sub.submittedAt)}
                </div>
              </article>
            `;
          })
          .join("")}
      </div>
    `;

    container.querySelectorAll("[data-select-sub]").forEach((el) => {
      el.addEventListener("click", () => {
        stopAudioSimulation();
        state.selectedSubId = el.getAttribute("data-select-sub");
        resetAiState(state.selectedSubId);
        renderQueue();
        renderDetail();
      });
    });
  }

  function renderDetail() {
    const panel = document.getElementById("grading-detail-root");
    if (!panel) return;

    const sub = state.submissions.find((s) => String(s.id) === String(state.selectedSubId));
    if (!sub) {
      renderEmpty(panel, "Hãy chọn một bài nộp trong hàng đợi bên trái để bắt đầu chấm điểm.");
      return;
    }

    const stu = getStudent(sub.studentId);
    const asg = getAssignment(sub.assignmentId);
    const isSpeaking = Boolean(sub.audioUrl) || asg.type === "speaking";
    const wordCount = String(sub.content || "").trim().split(/\s+/).filter(Boolean).length;
    const isGraded = sub.status === "graded";

    const speakingProfile = isSpeaking ? getSpeakingProfile(sub, stu, asg) : null;
    const initialDurationSec = speakingProfile
      ? estimateSpeechSeconds(speakingProfile.script, getDefaultAudioSpeed())
      : 0;

    panel.innerHTML = `
      <div class="card-header" style="flex-wrap:wrap;">
        <div>
          <div class="flex items-center gap-2 mb-1" style="flex-wrap:wrap;">
            <h2 class="card-title">${escapeHtml(stu.name)}</h2>
            <span class="badge badge-teal">${escapeHtml(asg.level)}</span>
            <span class="badge ${isSpeaking ? "badge-amber" : "badge-info"}">${isSpeaking ? "Speaking" : "Writing"}</span>
            ${
              isGraded
                ? `<span class="badge badge-success">Đã chấm: ${Number(sub.score).toFixed(1)} / 10</span>`
                : `<span class="badge badge-amber">Chờ chấm</span>`
            }
          </div>
          <p class="text-caption">
            Bài tập: <strong>${escapeHtml(asg.title)}</strong> · Nộp lúc ${formatDateTime(sub.submittedAt)}
          </p>
        </div>
      </div>

      <!-- Student Submission Content -->
      <div
        style="padding:16px;border-radius:var(--radius-md);background:var(--color-surface-subtle);border:1px solid var(--color-border);margin-bottom:16px;"
      >
        <div class="flex items-center justify-between gap-2 mb-2">
          <strong style="font-size:12.5px;text-transform:uppercase;color:var(--color-text-muted);">
            ${isSpeaking ? "Bản ghi âm & Mô tả bài Speaking" : `Nội dung bài viết Writing (${wordCount} từ)`}
          </strong>
        </div>

        <p style="font-size:14.5px;line-height:1.7;color:var(--color-ink);margin-bottom:${isSpeaking ? "14px" : "0"};">
          ${escapeHtml(sub.content || "(Sinh viên không nhập mô tả kèm theo)")}
        </p>

        ${
          isSpeaking
            ? `
            <div
              style="padding:12px 14px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);display:flex;align-items:center;gap:12px;flex-wrap:wrap;"
            >
              <button type="button" class="btn btn-primary btn-sm" id="btn-play-audio" style="min-height:36px;">
                ▶ Phát Audio
              </button>
              <div style="flex:1;min-width:160px;">
                <div style="font-size:12.5px;font-weight:700;color:var(--color-ink);margin-bottom:5px;">
                  Bản ghi âm bài nói của ${escapeHtml(stu.name)}
                </div>
                <div style="height:6px;border-radius:999px;background:var(--color-border);overflow:hidden;">
                  <div id="gr-audio-bar" style="height:100%;width:0%;background:var(--color-primary);transition:width 0.2s linear;"></div>
                </div>
              </div>
              <span id="gr-audio-time" style="font-size:12px;font-weight:700;color:var(--color-text-muted);">00:00 / ${formatMmSs(initialDurationSec)}</span>
            </div>
            <div style="margin-top:10px;">
              <button type="button" class="btn btn-ghost btn-sm" id="btn-toggle-script" style="min-height:28px;padding:0 8px;font-size:12px;color:var(--color-primary);">
                ▾ Xem lời thoại bài nói (Tiếng Anh)
              </button>
              <div
                id="gr-speaking-script"
                class="hidden"
                style="margin-top:8px;padding:12px 14px;border-radius:var(--radius-md);background:var(--color-surface);border:1px dashed var(--color-border);font-size:13.5px;line-height:1.65;color:var(--color-text-secondary);font-style:italic;"
              >
                "${escapeHtml(speakingProfile.script)}"
              </div>
            </div>`
            : ""
        }
      </div>

      <!-- AI-2: Preliminary Grading Assistant -->
      <div id="ai-grading-root" style="margin-bottom:16px;"></div>

      <!-- Quick Rubric Chips -->
      <div style="margin-bottom:16px;">
        <div style="font-size:12.5px;font-weight:700;color:var(--color-text-muted);margin-bottom:8px;text-transform:uppercase;">
          Chọn nhanh tiêu chí Rubric (tự điền vào nhận xét)
        </div>
        <div class="chip-group" id="gr-rubric-chips">
          ${RUBRIC_CRITERIA.map(
            (r, idx) =>
              `<button type="button" class="chip" data-rubric-idx="${idx}" style="font-size:12px;min-height:32px;">+ ${escapeHtml(r.label)}</button>`
          ).join("")}
        </div>
      </div>

      <!-- Grading Form -->
      <form id="form-grade-submission" novalidate>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label" for="gr-score">
              Điểm số (thang 0 – 10) <span style="color:var(--color-danger);">*</span>
            </label>
            <input
              class="form-control"
              id="gr-score"
              type="number"
              min="0"
              max="10"
              step="0.5"
              value="${sub.score !== null && sub.score !== undefined ? sub.score : ""}"
              placeholder="VD: 8.5"
              required
            />
            <div class="form-error hidden" id="err-gr-score"></div>
          </div>

          <div class="form-group">
            <label class="form-label">Trạng thái sau khi lưu</label>
            <div style="padding:10px 14px;border-radius:var(--radius-md);background:var(--color-success-soft);color:var(--color-success);font-size:13px;font-weight:700;">
              ✓ Đã chấm — Hiển thị ngay cho Sinh viên
            </div>
          </div>
        </div>

        <div class="form-group">
          <label class="form-label" for="gr-feedback">
            Nhận xét gửi Sinh viên <span style="color:var(--color-danger);">*</span>
          </label>
          <textarea
            class="form-textarea"
            id="gr-feedback"
            rows="4"
            placeholder="Nhập nhận xét chi tiết về điểm mạnh và điểm cần cải thiện..."
            required
          >${escapeHtml(sub.feedback || "")}</textarea>
          <div class="form-error hidden" id="err-gr-feedback"></div>
        </div>

        <div class="flex gap-2" style="justify-content:flex-end;">
          <button type="submit" class="btn btn-primary" id="btn-save-grade">
            ${isGraded ? "Cập nhật điểm & Phản hồi" : "Lưu điểm & Gửi phản hồi"}
          </button>
        </div>
      </form>
    `;

    // Toggle speaking transcript
    const toggleScriptBtn = document.getElementById("btn-toggle-script");
    const scriptBox = document.getElementById("gr-speaking-script");
    if (toggleScriptBtn && scriptBox) {
      toggleScriptBtn.addEventListener("click", () => {
        const isHidden = scriptBox.classList.toggle("hidden");
        toggleScriptBtn.textContent = isHidden
          ? "▾ Xem lời thoại bài nói (Tiếng Anh)"
          : "▴ Ẩn lời thoại bài nói";
      });
    }

    // Preload real MP3 metadata to display exact audio duration
    const audioSrc = isSpeaking ? resolveAudioSrc(sub.audioUrl) : "";
    if (audioSrc) {
      const probe = new Audio(audioSrc);
      probe.preload = "metadata";
      probe.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(probe.duration) && probe.duration > 0) {
          const timeEl = document.getElementById("gr-audio-time");
          if (timeEl && !state.isPlayingAudio) {
            timeEl.textContent = `00:00 / ${formatMmSs(probe.duration)}`;
          }
        }
      });
    }

    // Audio player: real HTML5 MP3 first (exact duration & studio voice), Web Speech API fallback
    const playBtn = document.getElementById("btn-play-audio");
    if (playBtn && speakingProfile) {
      const playWithSpeechFallback = (displayRate, engineRate) => {
        const totalSec = estimateSpeechSeconds(speakingProfile.script, displayRate);
        const totalLabel = formatMmSs(totalSec);
        const startedAt = Date.now();
        const barEl = document.getElementById("gr-audio-bar");
        const timeInitEl = document.getElementById("gr-audio-time");
        if (barEl) barEl.style.width = "0%";
        if (timeInitEl) timeInitEl.textContent = `00:00 / ${totalLabel}`;

        if ("speechSynthesis" in window && speakingProfile.script) {
          if (speakTimer) {
            clearTimeout(speakTimer);
            speakTimer = null;
          }
          window.speechSynthesis.cancel();
          const voice = pickEnglishVoice(speakingProfile.gender);
          const u = new SpeechSynthesisUtterance(speakingProfile.script);
          u.lang = voice?.lang || "en-US";
          if (voice) u.voice = voice;
          u.rate = engineRate;
          u.pitch = speakingProfile.pitch;
          u.onend = () => {
            if (activeUtterance === u) {
              stopAudioSimulation();
              const bar = document.getElementById("gr-audio-bar");
              const timeEl = document.getElementById("gr-audio-time");
              if (bar) bar.style.width = "100%";
              if (timeEl) timeEl.textContent = `${totalLabel} / ${totalLabel}`;
              if (playBtn) playBtn.textContent = "▶ Phát lại";
            }
          };
          u.onerror = () => {
            if (activeUtterance === u) {
              stopAudioSimulation();
              if (playBtn) playBtn.textContent = "▶ Phát Audio";
            }
          };
          activeUtterance = u;
          speakTimer = setTimeout(() => {
            speakTimer = null;
            if (state.isPlayingAudio && activeUtterance === u) {
              window.speechSynthesis.speak(u);
            }
          }, 40);
        }

        state.audioTimer = setInterval(() => {
          const elapsedSec = (Date.now() - startedAt) / 1000;
          const pct = Math.min(98, (elapsedSec / totalSec) * 100);
          state.audioProgress = pct;
          const bar = document.getElementById("gr-audio-bar");
          const timeEl = document.getElementById("gr-audio-time");
          if (bar) bar.style.width = `${pct}%`;
          if (timeEl) {
            timeEl.textContent = `${formatMmSs(Math.min(totalSec, elapsedSec))} / ${totalLabel}`;
          }
          if (elapsedSec >= totalSec + 2 && !("speechSynthesis" in window)) {
            stopAudioSimulation();
            if (bar) bar.style.width = "100%";
            if (playBtn) playBtn.textContent = "▶ Phát lại";
          }
        }, 200);
      };

      playBtn.addEventListener("click", () => {
        if (state.isPlayingAudio) {
          stopAudioSimulation();
          playBtn.textContent = "▶ Phát Audio";
          return;
        }
        state.isPlayingAudio = true;
        state.audioProgress = 0;
        const displayRate = getDefaultAudioSpeed();
        const engineRate =
          displayRate <= 0.8
            ? Math.max(0.45, Number((displayRate * 0.65).toFixed(2)))
            : displayRate >= 1.2
              ? Number((displayRate * 1.12).toFixed(2))
              : displayRate;
        const rateLabel = Number.isInteger(displayRate) ? displayRate.toFixed(1) : String(displayRate);
        playBtn.textContent = "⏸ Tạm dừng";
        showToast(`Đang phát Audio bài nộp (${rateLabel}x)...`, "success");

        if (audioSrc) {
          const audio = new Audio(audioSrc);
          audio.playbackRate = displayRate;
          activeAudio = audio;

          const syncBar = () => {
            if (activeAudio !== audio) return;
            const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 1;
            const pct = Math.min(100, (audio.currentTime / dur) * 100);
            const bar = document.getElementById("gr-audio-bar");
            const timeEl = document.getElementById("gr-audio-time");
            if (bar) bar.style.width = `${pct}%`;
            if (timeEl) timeEl.textContent = `${formatMmSs(audio.currentTime)} / ${formatMmSs(dur)}`;
          };

          audio.addEventListener("loadedmetadata", syncBar);
          audio.addEventListener("timeupdate", syncBar);
          audio.addEventListener("ended", () => {
            if (activeAudio !== audio) return;
            const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
            stopAudioSimulation();
            const bar = document.getElementById("gr-audio-bar");
            const timeEl = document.getElementById("gr-audio-time");
            if (bar) bar.style.width = "100%";
            if (timeEl && dur > 0) timeEl.textContent = `${formatMmSs(dur)} / ${formatMmSs(dur)}`;
            if (playBtn) playBtn.textContent = "▶ Phát lại";
          });
          audio.addEventListener("error", () => {
            if (activeAudio !== audio) return;
            activeAudio = null;
            playWithSpeechFallback(displayRate, engineRate);
          });

          audio.play().catch(() => {
            if (activeAudio !== audio) return;
            activeAudio = null;
            playWithSpeechFallback(displayRate, engineRate);
          });
        } else {
          playWithSpeechFallback(displayRate, engineRate);
        }
      });
    }

    // Render AI-2 Preliminary Grading Assistant
    if (String(state.ai.subId) !== String(sub.id)) {
      resetAiState(sub.id);
    }
    renderAiPanel(sub, stu, asg, isSpeaking, speakingProfile);

    // Rubric quick-insert chips
    panel.querySelectorAll("[data-rubric-idx]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const idx = Number(chip.getAttribute("data-rubric-idx"));
        const rubric = RUBRIC_CRITERIA[idx];
        const fbEl = document.getElementById("gr-feedback");
        if (!rubric || !fbEl) return;
        const current = fbEl.value.trim();
        if (!current.includes(rubric.note)) {
          fbEl.value = current ? `${current} ${rubric.note}` : rubric.note;
        }
        chip.classList.add("active");
        fbEl.classList.remove("is-invalid");
        document.getElementById("err-gr-feedback")?.classList.add("hidden");
      });
    });

    // Save Grade Submit
    document.getElementById("form-grade-submission")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const scoreInput = document.getElementById("gr-score");
      const fbInput = document.getElementById("gr-feedback");
      const errScore = document.getElementById("err-gr-score");
      const errFb = document.getElementById("err-gr-feedback");

      scoreInput.classList.remove("is-invalid");
      fbInput.classList.remove("is-invalid");
      errScore.classList.add("hidden");
      errFb.classList.add("hidden");

      const scoreVal = Number(scoreInput.value);
      const feedback = fbInput.value.trim();

      let valid = true;
      if (scoreInput.value.trim() === "" || Number.isNaN(scoreVal) || scoreVal < 0 || scoreVal > 10) {
        scoreInput.classList.add("is-invalid");
        errScore.textContent = "Điểm số phải là số hợp lệ từ 0 đến 10.";
        errScore.classList.remove("hidden");
        valid = false;
      }
      if (!feedback || feedback.length < 5) {
        fbInput.classList.add("is-invalid");
        errFb.textContent = "Vui lòng nhập nhận xét tối thiểu 5 ký tự (hoặc chọn nhanh tiêu chí Rubric).";
        errFb.classList.remove("hidden");
        valid = false;
      }
      if (!valid) return;

      const btn = document.getElementById("btn-save-grade");
      btn.disabled = true;
      btn.textContent = "Đang lưu điểm...";

      try {
        const updated = await api.update("submissions", sub.id, {
          score: scoreVal,
          feedback,
          status: "graded",
          gradedAt: new Date().toISOString(),
        });
        const idx = state.submissions.findIndex((s) => String(s.id) === String(sub.id));
        if (idx !== -1 && updated) state.submissions[idx] = updated;
        showToast(`Đã lưu điểm ${scoreVal}/10 và gửi phản hồi cho ${stu.name}!`, "success");
        renderPage();
      } catch {
        showToast("Không thể lưu kết quả chấm bài. Vui lòng thử lại.", "error");
      } finally {
        btn.disabled = false;
      }
    });
  }

  function renderAiPanel(sub, stu, asg, isSpeaking, speakingProfile) {
    const aiRoot = document.getElementById("ai-grading-root");
    if (!aiRoot) return;

    const { phase, focus, result, errorMessage } = state.ai;

    const headerBar = `
      <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;margin-bottom:${phase === "idle" ? "10px" : "12px"};">
        <div class="flex items-center gap-2" style="flex-wrap:wrap;">
          <strong style="font-size:13.5px;color:var(--color-ink);">✨ Trợ lý AI chấm điểm sơ bộ</strong>
          <span class="badge badge-info" style="font-size:11px;">Tham khảo</span>
        </div>
        <div class="flex items-center gap-2" style="flex-wrap:wrap;">
          <select
            id="ai-focus-select"
            class="form-select"
            aria-label="Chọn trọng tâm phân tích AI"
            style="min-height:32px;padding:4px 10px;width:auto;font-size:12px;"
            ${phase === "processing" ? "disabled" : ""}
          >
            <option value="balanced" ${focus === "balanced" ? "selected" : ""}>Đánh giá toàn diện</option>
            <option value="vocabulary" ${focus === "vocabulary" ? "selected" : ""}>Ưu tiên Từ vựng &amp; Chủ đề</option>
            <option value="grammar" ${focus === "grammar" ? "selected" : ""}>Ưu tiên Ngữ pháp &amp; Lỗi</option>
          </select>
          <button
            type="button"
            class="btn btn-primary btn-sm"
            id="btn-ai-analyze"
            style="min-height:32px;padding:0 12px;font-size:12px;"
            ${phase === "processing" ? "disabled" : ""}
          >
            ${
              phase === "processing"
                ? "Đang phân tích..."
                : phase === "result" || phase === "accepted"
                  ? "↻ Phân tích lại"
                  : "✨ Phân tích bài nộp"
            }
          </button>
        </div>
      </div>
    `;

    let bodyHtml = "";

    if (phase === "idle") {
      bodyHtml = `
        <div class="flex items-center justify-between gap-2" style="flex-wrap:wrap;font-size:12.5px;color:var(--color-text-secondary);">
          <span>Phân tích nhanh độ dài, từ khóa theo chủ đề và các lỗi tiếng Anh phổ biến để gợi ý điểm &amp; nhận xét tham khảo.</span>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-ai-manual" style="min-height:26px;padding:0 8px;font-size:12px;">
            Bỏ qua &amp; chấm thủ công
          </button>
        </div>
      `;
    } else if (phase === "processing") {
      bodyHtml = `
        <div style="padding:14px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div class="flex items-center gap-3">
            <span class="spinner" style="width:18px;height:18px;border-width:2px;flex-shrink:0;" aria-hidden="true"></span>
            <div style="font-size:13px;color:var(--color-ink);">
              <strong>Đang phân tích bài ${isSpeaking ? "Speaking" : "Writing"}...</strong>
              <div style="font-size:12px;color:var(--color-text-muted);">Kiểm tra độ dài, từ khóa chủ đề và các lỗi ngữ pháp phổ biến</div>
            </div>
          </div>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-ai-cancel" style="min-height:30px;padding:0 10px;font-size:12px;">
            Hủy &amp; chấm thủ công
          </button>
        </div>
      `;
    } else if (phase === "error") {
      bodyHtml = `
        <div class="alert alert-danger" role="alert" style="margin:0;display:flex;flex-direction:column;gap:10px;">
          <div style="font-size:13px;">
            <strong>Không thể phân tích tự động:</strong> ${escapeHtml(errorMessage || "Đã xảy ra sự cố khi xử lý nội dung bài nộp.")}
          </div>
          <div class="flex gap-2" style="flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-ai-retry" style="min-height:30px;padding:0 12px;font-size:12px;">
              ↻ Thử phân tích lại
            </button>
            <button type="button" class="btn btn-ghost btn-sm" id="btn-ai-manual" style="min-height:30px;padding:0 10px;font-size:12px;">
              Chuyển sang chấm thủ công
            </button>
          </div>
        </div>
      `;
    } else if (phase === "accepted" && result) {
      bodyHtml = `
        <div class="alert alert-success" style="margin:0;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <span style="font-size:13px;">
            ✓ Đã áp dụng điểm gợi ý <strong>${result.score.toFixed(1)} / 10</strong> và nhận xét vào biểu mẫu bên dưới. Hãy kiểm tra lại rồi bấm <strong>Lưu điểm</strong>.
          </span>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-ai-show-result" style="min-height:28px;padding:0 10px;font-size:12px;">
            Xem lại phân tích
          </button>
        </div>
      `;
    } else if (phase === "rejected") {
      bodyHtml = `
        <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <span style="font-size:12.5px;color:var(--color-text-secondary);">
            Đã bỏ qua gợi ý AI — bạn đang chấm bài thủ công bên dưới.
          </span>
          <button type="button" class="btn btn-ghost btn-sm" id="btn-ai-retry" style="min-height:26px;padding:0 8px;font-size:12px;color:var(--color-primary);">
            ✨ Phân tích lại
          </button>
        </div>
      `;
    } else if (phase === "result" && result) {
      bodyHtml = `
        <div style="display:flex;flex-direction:column;gap:12px;">
          <!-- Suggested Score & 3 Sub-metrics -->
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:10px;">
            <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--color-primary-bg);border:1px solid var(--color-primary);">
              <div style="font-size:11px;font-weight:700;color:var(--color-primary);text-transform:uppercase;">Điểm đề xuất</div>
              <div style="font-size:20px;font-weight:800;color:var(--color-primary);">${result.score.toFixed(1)} / 10</div>
            </div>
            <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);">
              <div style="font-size:11px;font-weight:700;color:var(--color-text-muted);text-transform:uppercase;">Độ dài (${result.lengthScore}/3.0)</div>
              <div style="font-size:12.5px;font-weight:600;color:var(--color-ink);margin-top:2px;">${escapeHtml(result.lengthLabel)}</div>
            </div>
            <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);">
              <div style="font-size:11px;font-weight:700;color:var(--color-text-muted);text-transform:uppercase;">Từ khóa (${result.keywordScore}/3.5)</div>
              <div style="font-size:12.5px;font-weight:600;color:var(--color-ink);margin-top:2px;">Khớp ${result.matchedKeywords.length} từ · ${escapeHtml(result.packLabel)}</div>
            </div>
            <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);">
              <div style="font-size:11px;font-weight:700;color:var(--color-text-muted);text-transform:uppercase;">Ngữ pháp (${result.grammarScore}/3.5)</div>
              <div style="font-size:12.5px;font-weight:600;color:var(--color-ink);margin-top:2px;">${result.issues.length} lưu ý gợi ý</div>
            </div>
          </div>

          <!-- Keywords -->
          <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);">
            <div style="font-size:12px;font-weight:700;color:var(--color-text-muted);margin-bottom:6px;">TỪ KHÓA PHÁT HIỆN &amp; GỢI Ý BỔ SUNG</div>
            <div class="flex gap-1" style="flex-wrap:wrap;">
              ${
                result.matchedKeywords.length > 0
                  ? result.matchedKeywords.map((kw) => `<span class="badge badge-success">✓ ${escapeHtml(kw)}</span>`).join("")
                  : `<span class="badge badge-amber">Chưa thấy từ khóa chủ đề nổi bật</span>`
              }
              ${result.missingKeywords.map((kw) => `<span class="badge badge-neutral">+ Gợi ý: ${escapeHtml(kw)}</span>`).join("")}
            </div>
          </div>

          <!-- Common Issues -->
          <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--color-surface);border:1px solid var(--color-border);">
            <div style="font-size:12px;font-weight:700;color:var(--color-text-muted);margin-bottom:6px;">KIỂM TRA LỖI PHỔ BIẾN</div>
            ${
              result.issues.length > 0
                ? `<ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.6;color:var(--color-ink);">
                    ${result.issues.map((it) => `<li>${escapeHtml(it)}</li>`).join("")}
                   </ul>`
                : `<div style="font-size:13px;color:var(--color-success);">✓ Không phát hiện lỗi chính tả hay ngữ pháp cơ bản.</div>`
            }
          </div>

          <!-- Explanation + Draft Feedback -->
          <div style="padding:10px 12px;border-radius:var(--radius-md);background:var(--color-surface);border:1px dashed var(--color-primary);">
            <div style="font-size:12px;font-weight:700;color:var(--color-primary);margin-bottom:4px;">GIẢI THÍCH CÁCH CHẤM</div>
            <p style="font-size:12.5px;line-height:1.6;color:var(--color-text-secondary);margin:0 0 8px 0;">${escapeHtml(result.explanation)}</p>
            <div style="font-size:12px;font-weight:700;color:var(--color-ink);margin-bottom:4px;">NHẬN XÉT GỢI Ý:</div>
            <p style="font-size:13px;line-height:1.6;color:var(--color-ink);margin:0;">"${escapeHtml(result.suggestedFeedback)}"</p>
          </div>

          <!-- Accept / Edit / Reject Actions -->
          <div class="flex items-center gap-2" style="flex-wrap:wrap;justify-content:flex-end;">
            <button type="button" class="btn btn-ghost btn-sm" id="btn-ai-reject" style="min-height:34px;font-size:12.5px;">
              ✕ Bỏ qua (Chấm thủ công)
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="btn-ai-edit" style="min-height:34px;font-size:12.5px;">
              ✎ Sửa trước khi lưu
            </button>
            <button type="button" class="btn btn-primary btn-sm" id="btn-ai-accept" style="min-height:34px;font-size:12.5px;">
              ✓ Chấp nhận gợi ý
            </button>
          </div>
        </div>
      `;
    }

    aiRoot.innerHTML = `
      <div
        style="padding:14px 16px;border-radius:var(--radius-md);background:var(--color-surface-subtle);border:1px solid var(--color-border);"
      >
        ${headerBar}
        ${bodyHtml}
      </div>
    `;

    const runAnalysis = () => {
      if (state.ai.timerId) {
        clearTimeout(state.ai.timerId);
        state.ai.timerId = null;
      }
      state.ai.subId = sub.id;
      state.ai.phase = "processing";
      state.ai.errorMessage = "";
      renderAiPanel(sub, stu, asg, isSpeaking, speakingProfile);

      state.ai.timerId = setTimeout(() => {
        state.ai.timerId = null;
        if (String(state.selectedSubId) !== String(sub.id)) return;

        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          state.ai.phase = "error";
          state.ai.errorMessage = "Mất kết nối mạng tạm thời. Bạn có thể thử lại hoặc chấm thủ công bên dưới.";
          renderAiPanel(sub, stu, asg, isSpeaking, speakingProfile);
          return;
        }

        const output = analyzeSubmissionWithAI(sub, stu, asg, isSpeaking, speakingProfile, state.ai.focus);
        if (!output.ok) {
          state.ai.phase = "error";
          state.ai.errorMessage = output.errorMessage;
        } else {
          state.ai.phase = "result";
          state.ai.result = output;
        }
        renderAiPanel(sub, stu, asg, isSpeaking, speakingProfile);
      }, 650);
    };

    const applyToForm = (focusFeedback = false) => {
      if (!state.ai.result) return;
      const scoreEl = document.getElementById("gr-score");
      const fbEl = document.getElementById("gr-feedback");
      if (scoreEl) {
        scoreEl.value = state.ai.result.score;
        scoreEl.classList.remove("is-invalid");
        document.getElementById("err-gr-score")?.classList.add("hidden");
      }
      if (fbEl) {
        fbEl.value = state.ai.result.suggestedFeedback;
        fbEl.classList.remove("is-invalid");
        document.getElementById("err-gr-feedback")?.classList.add("hidden");
      }
      state.ai.phase = "accepted";
      renderAiPanel(sub, stu, asg, isSpeaking, speakingProfile);

      if (focusFeedback && fbEl) {
        fbEl.focus();
        fbEl.scrollIntoView({ behavior: "smooth", block: "center" });
        showToast("Đã điền gợi ý vào biểu mẫu — mời bạn chỉnh sửa trước khi lưu.", "success");
      } else {
        showToast(`Đã áp dụng điểm đề xuất ${state.ai.result.score.toFixed(1)}/10 & nhận xét gợi ý!`, "success");
      }
    };

    const switchToManual = () => {
      if (state.ai.timerId) {
        clearTimeout(state.ai.timerId);
        state.ai.timerId = null;
      }
      state.ai.phase = "rejected";
      renderAiPanel(sub, stu, asg, isSpeaking, speakingProfile);
      const scoreEl = document.getElementById("gr-score");
      if (scoreEl) scoreEl.focus();
    };

    document.getElementById("ai-focus-select")?.addEventListener("change", (e) => {
      state.ai.focus = e.target.value;
      if (state.ai.phase === "result" || state.ai.phase === "accepted") {
        runAnalysis();
      }
    });
    document.getElementById("btn-ai-analyze")?.addEventListener("click", runAnalysis);
    document.getElementById("btn-ai-retry")?.addEventListener("click", runAnalysis);
    document.getElementById("btn-ai-cancel")?.addEventListener("click", switchToManual);
    document.getElementById("btn-ai-manual")?.addEventListener("click", switchToManual);
    document.getElementById("btn-ai-reject")?.addEventListener("click", switchToManual);
    document.getElementById("btn-ai-accept")?.addEventListener("click", () => applyToForm(false));
    document.getElementById("btn-ai-edit")?.addEventListener("click", () => applyToForm(true));
    document.getElementById("btn-ai-show-result")?.addEventListener("click", () => {
      state.ai.phase = "result";
      renderAiPanel(sub, stu, asg, isSpeaking, speakingProfile);
    });
  }

  function formatDateTime(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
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
