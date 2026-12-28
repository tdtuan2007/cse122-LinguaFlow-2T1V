import { api } from "../api.js";
import {
  requireRole,
  renderLoading,
  renderError,
  showToast,
} from "../main.js";
import { renderAppShell } from "./layout.js";

const NOTIF_STATE_KEY = "linguaflow_notifs_state";

function getNotifState() {
  try {
    const raw = localStorage.getItem(NOTIF_STATE_KEY);
    return raw ? JSON.parse(raw) : { readIds: [], dismissedIds: [] };
  } catch {
    return { readIds: [], dismissedIds: [] };
  }
}

function saveNotifState(state) {
  localStorage.setItem(NOTIF_STATE_KEY, JSON.stringify(state));
}

const sessionUser = requireRole(["student", "teacher", "admin"]);

if (sessionUser) {
  let activeFilter = "all";
  let searchTerm = "";
  let allNotifications = [];

  renderAppShell({
    role: sessionUser.role,
    activePage: "notifications",
    pageTitle: "Trung tâm thông báo",
    pageSubtitle: "Theo dõi bài giao, điểm chấm, nhắc Streak và nhật ký hệ thống",
    searchPlaceholder: "Tìm theo tiêu đề hoặc nội dung thông báo...",
    onSearch: (val) => {
      searchTerm = val.trim().toLowerCase();
      renderView();
    },
  });

  const root = document.getElementById("notifications-root");

  async function loadNotifications() {
    renderLoading(root);
    try {
      const [assignments, submissions, users] = await Promise.all([
        api.getAll("assignments"),
        api.getAll("submissions"),
        api.getAll("users"),
      ]);

      const built = [];

      // 1. Assignments notifications
      assignments.slice(0, 3).forEach((asg) => {
        built.push({
          id: `asg-${asg.id}`,
          category: "assignment",
          badge: "Bài tập",
          badgeClass: "badge-info",
          title: `Bài tập mới: ${asg.title}`,
          body: `Kỹ năng ${asg.type === "speaking" ? "Nói (Speaking)" : "Viết (Writing)"} · Hạn nộp: ${formatDate(asg.dueDate)}.`,
          time: formatDate(asg.createdAt || asg.dueDate),
        });
      });

      // 2. Graded submissions notifications
      submissions.slice(0, 3).forEach((sub) => {
        const isGraded = sub.status === "graded" || sub.score != null;
        built.push({
          id: `sub-${sub.id}`,
          category: "assignment",
          badge: isGraded ? "Đã chấm điểm" : "Chờ chấm",
          badgeClass: isGraded ? "badge-success" : "badge-amber",
          title: isGraded
            ? `Bài nộp #${sub.id} đạt ${sub.score}/10 điểm`
            : `Bài nộp #${sub.id} đang chờ giảng viên chấm`,
          body: sub.feedback || "Đã ghi nhận tệp bài làm trên hệ thống LinguaFlow.",
          time: formatDate(sub.updatedAt || sub.createdAt),
        });
      });

      // 3. Streak & System notifications
      built.push({
        id: "sys-streak-1",
        category: "system",
        badge: "Chuỗi Streak",
        badgeClass: "badge-amber",
        title: `Duy trì chuỗi ${sessionUser.streak ?? 7} ngày luyện tập liên tiếp!`,
        body: "Hoàn thành ít nhất 15 thẻ Flashcard hoặc 1 bài Quiz hôm nay để không bị đứt chuỗi học tập.",
        time: "Hôm nay",
      });

      const lockedUser = users.find((u) => u.status === "disabled");
      if (lockedUser) {
        built.push({
          id: `sys-lock-${lockedUser.id}`,
          category: "system",
          badge: "Hệ thống",
          badgeClass: "badge-danger",
          title: `Cập nhật trạng thái tài khoản: ${lockedUser.email}`,
          body: `Tài khoản ${lockedUser.name} hiện đang ở trạng thái tạm khóa (disabled) theo kiểm duyệt quản trị.`,
          time: formatDate(lockedUser.updatedAt),
        });
      }

      allNotifications = built;
      renderView();
    } catch {
      renderError(root, loadNotifications);
    }
  }

  function renderView() {
    const state = getNotifState();
    const activeItems = allNotifications.filter((n) => !state.dismissedIds.includes(n.id));
    const unreadCount = activeItems.filter((n) => !state.readIds.includes(n.id)).length;

    const filtered = activeItems.filter((item) => {
      const isRead = state.readIds.includes(item.id);
      if (activeFilter === "unread" && isRead) return false;
      if (activeFilter === "assignment" && item.category !== "assignment") return false;
      if (activeFilter === "system" && item.category !== "system") return false;
      if (searchTerm) {
        const hay = `${item.title} ${item.body} ${item.badge}`.toLowerCase();
        if (!hay.includes(searchTerm)) return false;
      }
      return true;
    });

    root.innerHTML = `
      <div class="filter-bar">
        <div class="chip-group" role="tablist" aria-label="Lọc thông báo">
          <button type="button" class="chip ${activeFilter === "all" ? "active" : ""}" data-filter="all">Tất cả (${activeItems.length})</button>
          <button type="button" class="chip ${activeFilter === "unread" ? "active" : ""}" data-filter="unread">Chưa đọc (${unreadCount})</button>
          <button type="button" class="chip ${activeFilter === "assignment" ? "active" : ""}" data-filter="assignment">Bài tập &amp; Điểm</button>
          <button type="button" class="chip ${activeFilter === "system" ? "active" : ""}" data-filter="system">Streak &amp; Hệ thống</button>
        </div>

        <div class="flex gap-2" style="flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary btn-sm" id="btn-mark-all-read" ${unreadCount === 0 ? "disabled" : ""}>Đánh dấu tất cả đã đọc</button>
          <button type="button" class="btn btn-danger-soft btn-sm" id="btn-clear-all" ${activeItems.length === 0 ? "disabled" : ""}>Xóa tất cả</button>
        </div>
      </div>

      <section id="notif-list-container">
        ${
          filtered.length === 0
            ? renderEmptyBlock(activeItems.length === 0)
            : `<div style="display:flex;flex-direction:column;gap:12px;">
                ${filtered
                  .map((item) => {
                    const isRead = state.readIds.includes(item.id);
                    return `
                      <article class="card" style="padding:16px 18px;border-left:4px solid ${isRead ? "var(--color-border)" : "var(--color-primary)"};opacity:${isRead ? "0.82" : "1"};">
                        <div class="flex items-center justify-between gap-3" style="flex-wrap:wrap;margin-bottom:6px;">
                          <div class="flex items-center gap-2">
                            ${!isRead ? '<span style="width:9px;height:9px;border-radius:50%;background:var(--color-primary);display:inline-block;" title="Chưa đọc"></span>' : ""}
                            <span class="badge ${item.badgeClass}">${item.badge}</span>
                            <span class="text-caption">${item.time}</span>
                          </div>
                          <div class="flex gap-2">
                            ${
                              !isRead
                                ? `<button type="button" class="btn btn-ghost btn-sm" data-read-id="${item.id}">Đánh dấu đã đọc</button>`
                                : `<span class="text-caption" style="padding:0 6px;">Đã đọc</span>`
                            }
                            <button type="button" class="btn btn-ghost btn-sm" style="color:var(--color-danger);" data-dismiss-id="${item.id}">Ẩn</button>
                          </div>
                        </div>
                        <h3 style="font-size:15px;font-weight:800;color:var(--color-ink);margin-bottom:4px;">${item.title}</h3>
                        <p class="text-body text-muted">${item.body}</p>
                      </article>
                    `;
                  })
                  .join("")}
              </div>`
        }
      </section>
    `;

    bindEvents(activeItems);
  }

  function renderEmptyBlock(isCompletelyEmpty) {
    return `
      <div class="lf-state lf-empty" style="padding:48px 24px;">
        <div class="kpi-icon" style="width:58px;height:58px;border-radius:16px;">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
            <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
          </svg>
        </div>
        <h3 class="text-h3" style="margin-top:4px;">${isCompletelyEmpty ? "Bạn đã xem hết mọi thông báo!" : "Không có thông báo nào khớp bộ lọc"}</h3>
        <p class="text-body text-muted" style="max-width:400px;">
          ${
            isCompletelyEmpty
              ? "Khi có bài tập mới, điểm chấm từ giảng viên hoặc lời nhắc Streak, thông báo sẽ xuất hiện ngay tại đây."
              : "Hãy thử chuyển về mục Tất cả hoặc xóa từ khóa tìm kiếm để xem lại các thông báo hiện có."
          }
        </p>
        <div class="flex gap-2 mt-2">
          ${
            isCompletelyEmpty
              ? `<button type="button" class="btn btn-primary btn-sm" id="btn-restore-notifs">Khôi phục thông báo mẫu</button>`
              : `<button type="button" class="btn btn-secondary btn-sm" id="btn-reset-filter">Xem tất cả thông báo</button>`
          }
        </div>
      </div>
    `;
  }

  function bindEvents(activeItems) {
    root.querySelectorAll("[data-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeFilter = btn.dataset.filter;
        renderView();
      });
    });

    const markAllBtn = document.getElementById("btn-mark-all-read");
    if (markAllBtn) {
      markAllBtn.addEventListener("click", () => {
        const state = getNotifState();
        const merged = new Set([...state.readIds, ...activeItems.map((i) => i.id)]);
        saveNotifState({ ...state, readIds: [...merged] });
        showToast("Đã đánh dấu tất cả thông báo là đã đọc!", "success");
        renderView();
      });
    }

    const clearBtn = document.getElementById("btn-clear-all");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        const state = getNotifState();
        const merged = new Set([...state.dismissedIds, ...allNotifications.map((i) => i.id)]);
        saveNotifState({ ...state, dismissedIds: [...merged] });
        showToast("Đã dọn sạch hộp thư thông báo!", "success");
        renderView();
      });
    }

    root.querySelectorAll("[data-read-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const state = getNotifState();
        if (!state.readIds.includes(btn.dataset.readId)) {
          state.readIds.push(btn.dataset.readId);
          saveNotifState(state);
        }
        renderView();
      });
    });

    root.querySelectorAll("[data-dismiss-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const state = getNotifState();
        if (!state.dismissedIds.includes(btn.dataset.dismissId)) {
          state.dismissedIds.push(btn.dataset.dismissId);
          saveNotifState(state);
        }
        showToast("Đã ẩn thông báo.", "success");
        renderView();
      });
    });

    const restoreBtn = document.getElementById("btn-restore-notifs");
    if (restoreBtn) {
      restoreBtn.addEventListener("click", () => {
        saveNotifState({ readIds: [], dismissedIds: [] });
        showToast("Đã khôi phục thông báo mẫu!", "success");
        renderView();
      });
    }

    const resetFilterBtn = document.getElementById("btn-reset-filter");
    if (resetFilterBtn) {
      resetFilterBtn.addEventListener("click", () => {
        activeFilter = "all";
        searchTerm = "";
        const searchInput = document.getElementById("lf-global-search");
        if (searchInput) searchInput.value = "";
        renderView();
      });
    }
  }

  function formatDate(iso) {
    if (!iso) return "Gần đây";
    try {
      return new Date(iso).toLocaleDateString("vi-VN");
    } catch {
      return "Gần đây";
    }
  }

  loadNotifications();
}
