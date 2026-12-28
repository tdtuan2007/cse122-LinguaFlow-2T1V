import { requireRole, showToast } from "../main.js";
import { renderAppShell, initTheme, setTheme } from "./layout.js";

const SETTINGS_KEY = "linguaflow_settings";

const DEFAULT_SETTINGS = {
  theme: "light",
  fontSize: "normal",
  autoPronounce: true,
  quizSound: true,
  audioSpeed: "1.0",
  dailyWordGoal: 20,
  weeklyHoursGoal: 5,
  streakReminder: true,
  assignmentAlerts: true,
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      theme: initTheme(),
    };
  } catch {
    return { ...DEFAULT_SETTINGS, theme: initTheme() };
  }
}

function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  setTheme(settings.theme);
  document.documentElement.style.fontSize = settings.fontSize === "large" ? "17.5px" : "16px";
}

const sessionUser = requireRole(["student", "teacher", "admin"]);

if (sessionUser) {
  renderAppShell({
    role: sessionUser.role,
    activePage: "settings",
    pageTitle: "Cài đặt hệ thống",
    pageSubtitle: "Tùy chỉnh giao diện Sáng/Tối, âm thanh & mục tiêu học tập",
    showSearch: false,
  });

  const root = document.getElementById("settings-root");
  let settings = loadSettings();
  document.documentElement.style.fontSize = settings.fontSize === "large" ? "17.5px" : "16px";

  function renderSettings() {
    const isDark = settings.theme === "dark";

    root.innerHTML = `
      <div class="bento-grid">
        <!-- Card 1: Theme & Display -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Giao diện &amp; Hiển thị</h2>
              <p class="text-caption">Áp dụng tức thì toàn ứng dụng và lưu tự động vào LocalStorage</p>
            </div>
            <span class="badge badge-teal">${isDark ? "Chế độ Tối" : "Chế độ Sáng"}</span>
          </div>

          <div class="form-row mb-4">
            <button type="button" class="card" id="theme-card-light" style="cursor:pointer;text-align:left;padding:14px;border-width:2px;border-color:${!isDark ? "var(--color-primary)" : "var(--color-border)"};background:#ffffff;color:#0f172a;">
              <div class="flex items-center justify-between mb-4" style="margin-bottom:8px;">
                <strong style="font-size:13.5px;">Chế độ Sáng (Light)</strong>
                ${!isDark ? '<span class="badge badge-teal">Đang dùng</span>' : ""}
              </div>
              <div style="height:36px;border-radius:8px;background:linear-gradient(90deg,#0f766e 0%,#effaf8 50%,#ffffff 100%);border:1px solid #d4ebe7;"></div>
            </button>

            <button type="button" class="card" id="theme-card-dark" style="cursor:pointer;text-align:left;padding:14px;border-width:2px;border-color:${isDark ? "var(--color-primary-mint)" : "var(--color-border)"};background:#07191a;color:#f1f5f9;">
              <div class="flex items-center justify-between mb-4" style="margin-bottom:8px;">
                <strong style="font-size:13.5px;">Chế độ Tối (Dark)</strong>
                ${isDark ? '<span class="badge badge-amber">Đang dùng</span>' : ""}
              </div>
              <div style="height:36px;border-radius:8px;background:linear-gradient(90deg,#042f2e 0%,#0c2627 55%,#134e4a 100%);border:1px solid #1b4344;"></div>
            </button>
          </div>

          <div class="form-group" style="margin-bottom:0;">
            <label class="form-label" for="st-font-size">Cỡ chữ hiển thị (Trợ năng)</label>
            <select class="form-select" id="st-font-size">
              <option value="normal" ${settings.fontSize === "normal" ? "selected" : ""}>Tiêu chuẩn (14px — Khuyên dùng)</option>
              <option value="large" ${settings.fontSize === "large" ? "selected" : ""}>Lớn hơn (Dễ đọc khi ôn lâu)</option>
            </select>
          </div>
        </section>

        <!-- Card 2: Audio & Study Goals -->
        <section class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Âm thanh &amp; Mục tiêu luyện tập</h2>
              <p class="text-caption">Đồng bộ cho Flashcard 2 mặt, Luyện nghe &amp; Quiz</p>
            </div>
            <span class="badge badge-amber">Học tập</span>
          </div>

          <div class="flex items-center justify-between mb-4" style="padding-bottom:12px;border-bottom:1px solid var(--color-border);">
            <div>
              <strong style="display:block;font-size:13.5px;">Tự động phát âm khi lật Flashcard</strong>
              <span class="text-caption">Đọc mẫu giọng Anh-Anh / Anh-Mỹ ngay khi mở thẻ</span>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="st-auto-pronounce" ${settings.autoPronounce ? "checked" : ""} />
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div class="flex items-center justify-between mb-4" style="padding-bottom:12px;border-bottom:1px solid var(--color-border);">
            <div>
              <strong style="display:block;font-size:13.5px;">Âm thanh phản hồi bài Quiz</strong>
              <span class="text-caption">Phát tín hiệu nhỏ khi chọn đáp án đúng / sai</span>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="st-quiz-sound" ${settings.quizSound ? "checked" : ""} />
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div class="form-row">
            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" for="st-audio-speed">Tốc độ Audio mặc định</label>
              <select class="form-select" id="st-audio-speed">
                <option value="0.75" ${settings.audioSpeed === "0.75" ? "selected" : ""}>0.75x (Chậm · A2)</option>
                <option value="1.0" ${settings.audioSpeed === "1.0" ? "selected" : ""}>1.0x (Chuẩn · B1)</option>
                <option value="1.25" ${settings.audioSpeed === "1.25" ? "selected" : ""}>1.25x (Nhanh · B2+)</option>
              </select>
            </div>

            <div class="form-group" style="margin-bottom:0;">
              <label class="form-label" for="st-word-goal">Mục tiêu từ/ngày: <strong id="lbl-word-goal">${settings.dailyWordGoal} thẻ</strong></label>
              <input type="range" id="st-word-goal" min="10" max="50" step="5" value="${settings.dailyWordGoal}" style="width:100%;accent-color:var(--color-primary);margin-top:10px;" />
            </div>
          </div>
        </section>
      </div>

      <!-- Card 3: Notifications & Data Management -->
      <section class="card">
        <div class="card-header">
          <div>
            <h2 class="card-title">Thông báo &amp; Dữ liệu phiên học</h2>
            <p class="text-caption">Bật/tắt lời nhắc học tập và quản lý bộ nhớ tạm LocalStorage</p>
          </div>
        </div>

        <div class="bento-grid" style="margin-bottom:18px;">
          <div class="flex items-center justify-between" style="padding:14px;border:1px solid var(--color-border);border-radius:var(--radius-md);">
            <div>
              <strong style="display:block;font-size:13.5px;">Nhắc nhở giữ chuỗi Streak</strong>
              <span class="text-caption">Thông báo lúc 20:00 nếu chưa hoàn thành mục tiêu ngày</span>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="st-streak-rem" ${settings.streakReminder ? "checked" : ""} />
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div class="flex items-center justify-between" style="padding:14px;border:1px solid var(--color-border);border-radius:var(--radius-md);">
            <div>
              <strong style="display:block;font-size:13.5px;">Thông báo bài tập &amp; điểm chấm</strong>
              <span class="text-caption">Cập nhật ngay khi giảng viên giao bài hoặc gửi nhận xét</span>
            </div>
            <label class="toggle-switch">
              <input type="checkbox" id="st-assign-alert" ${settings.assignmentAlerts ? "checked" : ""} />
              <span class="toggle-slider"></span>
            </label>
          </div>
        </div>

        <div class="flex items-center justify-between gap-3" style="flex-wrap:wrap;padding-top:14px;border-top:1px solid var(--color-border);">
          <div class="flex gap-2" style="flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="btn-reset-settings">Khôi phục mặc định</button>
            <button type="button" class="btn btn-danger-soft btn-sm" id="btn-reset-seed">Đặt lại dữ liệu mẫu (Seed)</button>
          </div>
          <button type="button" class="btn btn-primary" id="btn-save-settings">Lưu toàn bộ cài đặt</button>
        </div>
      </section>
    `;

    bindEvents();
  }

  function bindEvents() {
    document.getElementById("theme-card-light").addEventListener("click", () => {
      settings.theme = "light";
      saveSettings(settings);
      renderSettings();
      showToast("Đã chuyển sang chế độ Sáng!", "success");
    });

    document.getElementById("theme-card-dark").addEventListener("click", () => {
      settings.theme = "dark";
      saveSettings(settings);
      renderSettings();
      showToast("Đã chuyển sang chế độ Tối!", "success");
    });

    const rangeEl = document.getElementById("st-word-goal");
    const lblEl = document.getElementById("lbl-word-goal");
    rangeEl.addEventListener("input", () => {
      lblEl.textContent = `${rangeEl.value} thẻ`;
    });

    document.getElementById("btn-save-settings").addEventListener("click", () => {
      settings = {
        ...settings,
        fontSize: document.getElementById("st-font-size").value,
        autoPronounce: document.getElementById("st-auto-pronounce").checked,
        quizSound: document.getElementById("st-quiz-sound").checked,
        audioSpeed: document.getElementById("st-audio-speed").value,
        dailyWordGoal: Number(rangeEl.value),
        streakReminder: document.getElementById("st-streak-rem").checked,
        assignmentAlerts: document.getElementById("st-assign-alert").checked,
      };
      saveSettings(settings);
      showToast("Đã lưu toàn bộ cài đặt thành công!", "success");
    });

    document.getElementById("btn-reset-settings").addEventListener("click", () => {
      settings = { ...DEFAULT_SETTINGS };
      saveSettings(settings);
      renderSettings();
      showToast("Đã khôi phục cài đặt mặc định!", "success");
    });

    document.getElementById("btn-reset-seed").addEventListener("click", () => {
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith("linguaflow_db_") || k === "linguaflow_seeded" || k === "linguaflow_notifs_state") {
          localStorage.removeItem(k);
        }
      });
      showToast("Đã đặt lại dữ liệu mẫu LocalStorage từ seed.json!", "success");
    });
  }

  renderSettings();
}
