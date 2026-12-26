/* ==========================================================================
   LinguaFlow — Shared Layout & Theme Module (js/modules/layout.js)
   Provides Sidebar, Topbar, Mobile Bottom Tab Bar, Guest Navbar & Theme sync
   for SV1 (Student/Guest), SV2 (Teacher/Auth), and SV3 (Admin/Shared).
   ========================================================================== */

import { getCurrentUser, logout } from "../main.js";

const THEME_STORAGE_KEY = "linguaflow_theme";
const SETTINGS_STORAGE_KEY = "linguaflow_settings";

const ICONS = {
  logo: `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>`,
  layers: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>`,
  headphones: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="m9 12 2 2 4-4"/></svg>`,
  doc: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2"/></svg>`,
  bell: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
  user: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  menu: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
  sun: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`,
  moon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
  logout: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
};

const ROLE_META = {
  student: { label: "Phân hệ Sinh viên", home: "student-dashboard.html" },
  teacher: { label: "Phân hệ Giảng viên", home: "teacher-dashboard.html" },
  admin: { label: "Phân hệ Quản trị viên", home: "admin-dashboard.html" },
};

const NAV_BY_ROLE = {
  student: [
    { key: "student-dashboard", label: "Tổng quan", short: "Tổng quan", href: "student-dashboard.html", icon: "home" },
    { key: "student-flashcard", label: "Flashcard 2 mặt", short: "Thẻ từ", href: "student-flashcard.html", icon: "layers" },
    { key: "student-listening", label: "Luyện nghe", short: "Nghe", href: "student-listening.html", icon: "headphones" },
    { key: "student-quiz", label: "Trắc nghiệm Quiz", short: "Quiz", href: "student-quiz.html", icon: "check" },
    { key: "student-submission", label: "Nộp bài Nói/Viết", short: "Nộp bài", href: "student-submission.html", icon: "doc" },
  ],
  teacher: [
    { key: "teacher-dashboard", label: "Tổng quan lớp học", short: "Lớp học", href: "teacher-dashboard.html", icon: "home" },
    { key: "teacher-vocab-manage", label: "Quản lý từ vựng", short: "Từ vựng", href: "teacher-vocab-manage.html", icon: "layers" },
    { key: "teacher-content-build", label: "Soạn Nghe & Quiz", short: "Soạn bài", href: "teacher-content-build.html", icon: "headphones" },
    { key: "teacher-assignment", label: "Giao bài tập", short: "Giao bài", href: "teacher-assignment.html", icon: "doc" },
    { key: "teacher-grading", label: "Chấm bài & Nhận xét", short: "Chấm bài", href: "teacher-grading.html", icon: "check" },
  ],
  admin: [
    { key: "admin-dashboard", label: "Tổng quan Admin", short: "Tổng quan", href: "admin-dashboard.html", icon: "home" },
    { key: "admin-user-management", label: "Quản lý tài khoản", short: "Users", href: "admin-user-management.html", icon: "users" },
    { key: "admin-config", label: "Cấu hình chương trình", short: "Cấu hình", href: "admin-config.html", icon: "sliders" },
    { key: "notifications", label: "Trung tâm thông báo", short: "T. báo", href: "notifications.html", icon: "bell" },
    { key: "settings", label: "Cài đặt hệ thống", short: "Cài đặt", href: "settings.html", icon: "settings" },
  ],
};

const SHARED_LINKS = [
  { key: "notifications", label: "Thông báo", href: "notifications.html", icon: "bell" },
  { key: "profile", label: "Hồ sơ cá nhân", href: "profile.html", icon: "user" },
  { key: "settings", label: "Cài đặt giao diện", href: "settings.html", icon: "settings" },
];

export function isInsidePagesDir() {
  return window.location.pathname.replace(/\\/g, "/").includes("/pages/");
}

export function resolvePageHref(filename) {
  if (filename === "index.html") {
    return isInsidePagesDir() ? "../index.html" : "index.html";
  }
  return isInsidePagesDir() ? filename : `pages/${filename}`;
}

export function getInitials(name = "LF") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "LF";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function initTheme() {
  const saved = localStorage.getItem(THEME_STORAGE_KEY) || "light";
  document.documentElement.dataset.theme = saved;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    document.documentElement.style.fontSize = parsed?.fontSize === "large" ? "17.5px" : "16px";
  } catch {
    document.documentElement.style.fontSize = "16px";
  }
  return saved;
}

export function setTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = next;
  localStorage.setItem(THEME_STORAGE_KEY, next);
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") {
        parsed.theme = next;
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(parsed));
      }
    }
  } catch {
    // Ignore malformed settings JSON
  }
  return next;
}

export function toggleTheme() {
  const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  return setTheme(current === "dark" ? "light" : "dark");
}

/**
 * Render shared Sidebar + Topbar + Mobile Bottom Tab Bar into an authenticated page.
 * Usage on any logged-in page:
 *   <div id="app-shell"></div>
 *   ...
 *   const mainEl = renderAppShell({ activePage: "student-dashboard", pageTitle: "Tổng quan SV" });
 * Or wrap existing <main id="page-content"> automatically when #app-shell is omitted.
 */
export function renderAppShell({
  role,
  activePage = "",
  pageTitle = "LinguaFlow",
  pageSubtitle = "",
  searchPlaceholder = "Tìm khóa học, từ vựng, bài nghe...",
  showSearch = true,
  onSearch = null,
} = {}) {
  initTheme();

  const user = getCurrentUser();
  const activeRole = role || user?.role || "student";
  const roleInfo = ROLE_META[activeRole] || ROLE_META.student;
  const primaryItems = NAV_BY_ROLE[activeRole] || NAV_BY_ROLE.student;
  const displayName = user?.name || "Người dùng LinguaFlow";
  const initials = getInitials(displayName);
  const currentTheme = document.documentElement.dataset.theme || "light";

  // Deduplicate shared links that already exist in Admin's primary nav
  const primaryKeys = new Set(primaryItems.map((i) => i.key));
  const extraShared = SHARED_LINKS.filter((i) => !primaryKeys.has(i.key));

  const sidebarHtml = `
    <aside class="sidebar" id="lf-sidebar" aria-label="Điều hướng chính">
      <a class="sidebar-brand" href="${resolvePageHref(roleInfo.home)}">
        <span class="brand-mark">${ICONS.logo}</span>
        <span>LinguaFlow</span>
      </a>
      <div class="sidebar-role-tag">${roleInfo.label}</div>
      <nav class="sidebar-nav">
        ${primaryItems
          .map(
            (item) => `
          <a class="sidebar-link ${activePage === item.key ? "active" : ""}" href="${resolvePageHref(item.href)}">
            ${ICONS[item.icon] || ""}
            <span>${item.label}</span>
          </a>`
          )
          .join("")}
        <div class="sidebar-divider"></div>
        ${extraShared
          .map(
            (item) => `
          <a class="sidebar-link ${activePage === item.key ? "active" : ""}" href="${resolvePageHref(item.href)}">
            ${ICONS[item.icon] || ""}
            <span>${item.label}</span>
          </a>`
          )
          .join("")}
      </nav>
      <div class="sidebar-footer">
        <button type="button" class="sidebar-logout" id="lf-logout-btn">
          ${ICONS.logout}
          <span>Đăng xuất</span>
        </button>
      </div>
    </aside>
    <div class="sidebar-backdrop" id="lf-sidebar-backdrop"></div>
  `;

  const topbarHtml = `
    <header class="topbar">
      <div class="topbar-left">
        <button type="button" class="menu-toggle" id="lf-menu-toggle" aria-label="Mở menu">
          ${ICONS.menu}
        </button>
        <div class="topbar-title-group">
          <div class="topbar-title">${pageTitle}</div>
          ${pageSubtitle ? `<div class="topbar-subtitle">${pageSubtitle}</div>` : ""}
        </div>
      </div>
      ${
        showSearch
          ? `<div class="topbar-search">
              ${ICONS.search}
              <input type="search" id="lf-global-search" placeholder="${searchPlaceholder}" aria-label="${searchPlaceholder}" />
            </div>`
          : ""
      }
      <div class="topbar-actions">
        <button type="button" class="icon-btn" id="lf-theme-toggle" title="Đổi giao diện Sáng / Tối" aria-label="Đổi giao diện Sáng / Tối">
          ${currentTheme === "dark" ? ICONS.sun : ICONS.moon}
        </button>
        <a class="icon-btn" href="${resolvePageHref("notifications.html")}" title="Thông báo" aria-label="Thông báo">
          ${ICONS.bell}
          <span class="notif-dot" aria-hidden="true"></span>
        </a>
        <a class="user-chip" href="${resolvePageHref("profile.html")}" title="Hồ sơ cá nhân">
          <span class="avatar-circle">${initials}</span>
          <span class="user-chip-name">${displayName}</span>
        </a>
      </div>
    </header>
  `;

  const bottomNavHtml = `
    <nav class="bottom-nav" aria-label="Điều hướng di động">
      ${primaryItems
        .map(
          (item) => `
        <a class="bottom-nav-item ${activePage === item.key ? "active" : ""}" href="${resolvePageHref(item.href)}">
          <span class="bottom-nav-icon">${ICONS[item.icon] || ""}</span>
          <span>${item.short}</span>
        </a>`
        )
        .join("")}
    </nav>
  `;

  // Preserve existing #page-content inner nodes if page already has static markup
  const existingContent = document.getElementById("page-content");
  const root = document.getElementById("app-shell") || document.body;

  if (existingContent && root === document.body) {
    const shell = document.createElement("div");
    shell.className = "app-shell";
    shell.innerHTML = `${sidebarHtml}<div class="main-wrapper">${topbarHtml}<main class="page-content" id="lf-main-slot"></main></div>${bottomNavHtml}`;
    document.body.prepend(shell);
    const slot = shell.querySelector("#lf-main-slot");
    slot.replaceWith(existingContent);
    existingContent.classList.add("page-content");
  } else {
    root.innerHTML = `<div class="app-shell">${sidebarHtml}<div class="main-wrapper">${topbarHtml}<main class="page-content" id="page-content"></main></div>${bottomNavHtml}</div>`;
  }

  // Bind Drawer, Theme, Search & Logout handlers
  const menuBtn = document.getElementById("lf-menu-toggle");
  const backdrop = document.getElementById("lf-sidebar-backdrop");
  const closeDrawer = () => document.body.classList.remove("sidebar-open");

  if (menuBtn) {
    menuBtn.addEventListener("click", () => document.body.classList.toggle("sidebar-open"));
  }
  if (backdrop) {
    backdrop.addEventListener("click", closeDrawer);
  }

  const themeBtn = document.getElementById("lf-theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = toggleTheme();
      themeBtn.innerHTML = next === "dark" ? ICONS.sun : ICONS.moon;
    });
  }

  const logoutBtn = document.getElementById("lf-logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => logout(resolvePageHref("login.html")));
  }

  const searchInput = document.getElementById("lf-global-search");
  if (searchInput && typeof onSearch === "function") {
    searchInput.addEventListener("input", (e) => onSearch(e.target.value));
  }

  return document.getElementById("page-content");
}

/**
 * Render shared Public Header for Guest pages (index, visitor-preview, register)
 */
export function renderPublicHeader({ containerId = "public-header", activePage = "index" } = {}) {
  initTheme();
  const host = document.getElementById(containerId);
  if (!host) return;

  const user = getCurrentUser();
  const currentTheme = document.documentElement.dataset.theme || "light";

  host.innerHTML = `
    <header class="public-header">
      <div class="public-header-inner">
        <a class="sidebar-brand" style="border:none;padding:0;height:auto;" href="${resolvePageHref("index.html")}">
          <span class="brand-mark">${ICONS.logo}</span>
          <span>LinguaFlow</span>
        </a>
        <nav class="public-nav" aria-label="Điều hướng khách">
          <a href="${resolvePageHref("index.html")}" class="${activePage === "index" ? "active" : ""}">Trang chủ</a>
          <a href="${resolvePageHref("visitor-preview.html")}" class="${activePage === "visitor-preview" ? "active" : ""}">Học thử miễn phí</a>
          <a href="${resolvePageHref("register.html")}" class="${activePage === "register" ? "active" : ""}">Đăng ký cấp độ</a>
        </nav>
        <div class="public-actions">
          <button type="button" class="icon-btn" id="lf-public-theme-toggle" title="Đổi Sáng / Tối" aria-label="Đổi Sáng / Tối">
            ${currentTheme === "dark" ? ICONS.sun : ICONS.moon}
          </button>
          ${
            user
              ? `<a class="btn btn-primary btn-sm" href="${resolvePageHref((ROLE_META[user.role] || ROLE_META.student).home)}">Vào bảng học tập</a>`
              : `<a class="btn btn-secondary btn-sm" href="${resolvePageHref("login.html")}">Đăng nhập</a>
                 <a class="btn btn-primary btn-sm" href="${resolvePageHref("register.html")}">Bắt đầu ngay</a>`
          }
        </div>
      </div>
    </header>
  `;

  const themeBtn = document.getElementById("lf-public-theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = toggleTheme();
      themeBtn.innerHTML = next === "dark" ? ICONS.sun : ICONS.moon;
    });
  }
}
