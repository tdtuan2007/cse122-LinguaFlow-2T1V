# Báo cáo sử dụng công cụ AI (AI Usage Disclosure) — Nhóm 2T1V

- **Học phần:** Phát triển ứng dụng Web cơ bản (`CSE122`) — Lớp **CSE122-67ANM01**
- **Dự án:** `cse122-LinguaFlow-2T1V` (**BTL-07** — Hệ thống hỗ trợ giảng dạy và học tập môn Ngoại ngữ)
- **Nhóm thực hiện:** Nhóm **2T1V** (SV1 Nguyễn Hoàng Tùng · SV2 Nguyễn Đình Vũ · SV3 Trịnh Đình Tuấn)

> Tuân thủ Mục 14 & Mục 21 đề tài BTL-07: Khai báo trung thực công cụ AI đã sử dụng, phân định rõ tính năng mô phỏng vs thực tế và đảm bảo 100% mã nguồn được sinh viên đọc hiểu, kiểm chứng.

---

## 1. Mục đích, Phạm vi, Công cụ AI & Phương pháp viết Prompt

### Công cụ AI đã sử dụng
- **Công cụ:** **Google Antigravity Code Assistant (Neon High)**.
- **Phạm vi hỗ trợ:** Phân tích yêu cầu đề bài, gợi ý hệ thống Design System token (Education Teal `#0F766E` / Course Amber `#D97706`), hỗ trợ sinh khung mã HTML/CSS/JS ban đầu, tra cứu Web Speech API (`speechSynthesis`) & quy tắc 3 tính năng AI mô phỏng, rà soát đồng bộ Figma–GitHub–Trello và viết script kiểm thử tự động.

### Phương pháp viết Prompt có kiểm soát của nhóm
- **Lập phương án trước khi code:** Với các phần việc lớn hoặc phức tạp, nhóm luôn yêu cầu AI xuất bản kế hoạch/phương án (tài liệu checklist/bản nháp) để cả 3 thành viên đọc duyệt, chỉnh sửa phạm vi rồi mới thực thi.
- **Chia nhỏ theo từng task & nhánh Git:** Mỗi prompt giới hạn rõ phạm vi file của từng thành viên (`feature/SV1`, `feature/SV2`, `feature/SV3`), không sinh mã ồ ạt, luôn chạy kiểm thử thật trên trình duyệt và review chéo qua Pull Request.

---

## 2. Bảng khai báo chi tiết theo từng thành viên

| Thành viên | Công cụ & Mức hỗ trợ | Prompt chính đã dùng | Phần AI hỗ trợ sinh | Phần sinh viên tự viết & tùy biến | Lỗi gặp phải & Cách kiểm chứng | Điều học được |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **SV1 — Nguyễn Hoàng Tùng**<br/>(`2551271233`)<br/>*Khách (3), SV (5), Responsive, AI-1, AI-3* | Google Antigravity Code Assistant (Neon High)<br/>**~45%** | Gợi ý cấu trúc 3 trang Khách, 5 trang Sinh viên, `responsive.css` cho 3 mốc `1440/768/375px` và thiết kế **AI-1** (Flashcard ngữ cảnh) + **AI-3** (Lộ trình ôn tập) đủ 7 bước. | Khung HTML5 ngữ nghĩa, hiệu ứng lật thẻ CSS 3D, khung đồng hồ đếm ngược Quiz và bộ khung trạng thái 7 bước cho AI-1, AI-3. | Tự nối dữ liệu thật từ `api.js`, tùy biến toàn bộ `css/responsive.css` cho 23 trang, đồng bộ tốc độ đọc & phím tắt từ `linguaflow_settings`, tự hoàn thiện logic phân tích từ "Cần ôn" & điểm Quiz của AI-3. | **Lỗi:** Nút trên 375px sát Bottom Tab Bar; cần tách sạch thay đổi Teacher trả lại SV2.<br/>**Kiểm chứng:** Test giả lập `375px / 768px / 1440px` + Console check 0 lỗi tràn ngang, 0 lỗi JS. | Làm chủ Responsive Mobile-first, CSS 3D transform, Web Speech API và quy trình trải nghiệm AI 7 bước. |
| **SV2 — Nguyễn Đình Vũ**<br/>(`2551271240`)<br/>*Auth (2), GV (5), Mock API, AI-2* | Google Antigravity Code Assistant (Neon High)<br/>**~45%** | Thiết kế schema `db.json` 10 thực thể, lớp `js/api.js` CRUD fallback `LocalStorage`, 5 trang Giảng viên, 2 trang Auth và **AI-2** chấm bài sơ bộ. | Cấu trúc JSON mẫu 10 bảng, khung `fetch` gọi JSON Server, khung bảng từ vựng, bộ sinh IPA tự động và khung quét từ khóa AI-2. | Tự biên soạn dữ liệu tiếng Anh thực tế (6 chủ đề, 8 flashcard IPA, 6 bài nghe, 5 quiz), tự viết chặn tài khoản `disabled` trong `login.js`, xóa mềm `api.archive`, ghép 3 file MP3 Speaking thật và tinh chỉnh chấm điểm AI-2. | **Lỗi:** Lỗi kết nối khi tắt JSON Server `localhost:3000`; lệch đồng bộ thanh tiến trình audio MP3.<br/>**Kiểm chứng:** Bổ sung fallback tự động từ `seed.json` → `LocalStorage`, test liên thông SV nộp ↔ GV chấm + F5. | Hiểu sâu kiến trúc Mock API, tách lớp dữ liệu `api.js`, xóa mềm (Archive) và tích hợp Audio thực. |
| **SV3 — Trịnh Đình Tuấn**<br/>(`2551271232`)<br/>*Admin (3), Chung (5), UI Kit, Tích hợp* | Google Antigravity Code Assistant (Neon High)<br/>**~50%** | Xây dựng hệ thống Design System `style.css`, khung điều hướng `layout.js`, 3 trang Admin + 5 trang dùng chung, rà soát Figma và script audit 23 trang. | Biến CSS token Teal/Amber & Dark Mode, khung Sidebar/Topbar/Bottom Tab Bar, khung bảng CRUD User/Topics và script kiểm thử headless. | Tự hoàn thiện Figma 23 màn hình Desktop/Mobile + 4 banner Profile theo vai trò, tự viết chặn Admin tự khóa mình (`isSelf`), đồng bộ `fontSize` & `theme` toàn hệ thống trong `layout.js`, review/merge PR và điều phối Trello. | **Lỗi:** Trình duyệt cache ES module cũ ở `profile.js` & 2 ô chỉ số bị rớt dọc; cỡ chữ lớn chưa tự áp dụng sang trang khác.<br/>**Kiểm chứng:** Thêm `?v=2`, `flex-wrap: nowrap`, sửa `initTheme()`, chạy audit tự động 23/23 trang 0 lỗi. | Thành thạo Design System, Dark Mode CSS variables, Git Flow (PR/Review/Merge) và quản trị chất lượng nhóm. |

---

## 3. Nhật ký ứng dụng AI theo các giai đoạn thực tế (09/12 → 31/12/2026)

| Giai đoạn / Ngày | Thành phần / Tệp tin chính | Mức AI hỗ trợ | Nội dung AI hỗ trợ & Phần sinh viên kiểm chứng, tùy biến |
| :---: | :--- | :---: | :--- |
| **09–16/12/2026**<br/>Khởi tạo & Thiết kế | `db.json`, `js/api.js`, `js/main.js`, Figma 23 màn hình | **~50%** | Gợi ý cấu trúc 10 thực thể dữ liệu và bảng màu Education Teal/Amber. Sinh viên tự hoàn thiện toàn bộ 23 màn hình Desktop/Mobile + 6 Prototype trên Figma, tự biên soạn dữ liệu tiếng Anh và viết cơ chế fallback `LocalStorage`. |
| **17–25/12/2026**<br/>Xây dựng 23 trang | `css/style.css`, `css/responsive.css`, `pages/*.html`, `js/modules/*.js` | **~45%** | Hỗ trợ dựng khung bố cục và mẫu hàm CRUD. Cả 3 thành viên tự triển khai đầy đủ 23/23 trang theo lát cắt dọc trên 3 nhánh `feature/SV1`, `feature/SV2`, `feature/SV3`, tự nối API thật, sửa lỗi nghiệp vụ và review chéo qua 20+ Pull Request. |
| **26–28/12/2026**<br/>Test & Tích hợp | `layout.js`, `profile.js`, `teacher-grading.js`, `assets/audio/*.mp3` | **~40%** | Hỗ trợ viết script kiểm thử tự động 23 trang (Console, 404, `375/768/1440px`, Dark Mode, phân quyền `403`). Sinh viên tự tích hợp 3 file MP3 Speaking thật, đồng bộ cỡ chữ/Dark Mode toàn hệ thống và tinh chỉnh ngôn ngữ giao diện. |
| **30–31/12/2026**<br/>3 Tính năng AI & Chốt | `student-flashcard.js` (AI-1), `teacher-grading.js` (AI-2), `student-dashboard.js` (AI-3) | **~50%** | Gợi ý kiến trúc rule-based đủ 7 bước trải nghiệm AI. SV1 & SV2 tự gắn dữ liệu thật từ `flashcards`, `quizResults`, `submissions`, kiểm thử đầy đủ Validation / Explanation / Accept-Edit-Reject / Save và quay đủ 23 video OBS giải thích từng dòng code. |

---

## 4. Phân định minh bạch tính năng Mô phỏng (Mock) vs Thực tế (Real Frontend)

- **Dữ liệu & API (Mock):** Sử dụng `db.json` chạy qua JSON Server (`http://localhost:3000`) khi chạy cục bộ, và tự động chuyển sang `assets/data/seed.json` kết hợp `LocalStorage` (khóa `linguaflow_db_*`) khi chạy tĩnh trên GitHub Pages — mọi thao tác Tạo/Sửa/Lưu trữ mềm đều lưu bền vững qua `F5` trong trình duyệt.
- **Phát âm & Âm thanh (Thực tế trên trình duyệt):** Sử dụng Web Speech API (`window.speechSynthesis`) đọc trực tiếp tiếng Anh chuẩn `en-US` theo tốc độ người dùng cài đặt, kết hợp phát trực tiếp 3 file audio `.mp3` thật trong `assets/audio/` tại màn hình chấm bài Speaking của Giảng viên.
- **Ghi âm Speaking & Khôi phục mật khẩu (Mô phỏng UI):** Mô phỏng thanh sóng âm, bộ đếm giây, đính kèm tên file và quy trình đặt lại mật khẩu ở phía Frontend; không sử dụng máy chủ gửi email hay lưu trữ tệp backend thực.
- **3 Tính năng AI nâng cao (`TASK-14` — Mô phỏng JS Rule-Based):** Toàn bộ **AI-1** (`student-flashcard.html`), **AI-2** (`teacher-grading.html`) và **AI-3** (`student-dashboard.html`) được xây dựng 100% bằng thuật toán JavaScript theo quy tắc kết hợp dữ liệu thật từ `db.json`, tuân thủ đầy đủ chuỗi 7 bước `Input → Validation → Processing → Result → Explanation → Accept / Edit / Reject → Save`, không gọi API LLM trả phí.

---

## 5. Cam kết Tính Liêm chính Học thuật & Minh chứng Kiểm soát Mã nguồn

Nhóm **2T1V** (SV1 **Nguyễn Hoàng Tùng** — `2551271233`, SV2 **Nguyễn Đình Vũ** — `2551271240`, SV3 **Trịnh Đình Tuấn** — `2551271232`) xin cam kết trung thực:

1. **Cam kết kiểm chứng:** 100% mã nguồn được cả 3 thành viên đọc hiểu, tự kiểm thử trực tiếp trên trình duyệt (Desktop/Mobile/Dark Mode), sửa lỗi phát sinh và tự quay video OBS giải thích từng dòng code.
2. Toàn bộ **23 màn hình** và **3 tính năng AI** đều được kiểm chứng trực tiếp qua **100+ commits**, **35+ Pull Request** review chéo trên GitHub và minh chứng bằng **3 danh sách phát Video OBS (23 video có mặt sinh viên trực tiếp giải thích từng dòng code)**:
   - **SV1 — Nguyễn Hoàng Tùng (8 video):** [https://youtube.com/playlist?list=PLN36lrmhxOrg&si=H-dehm9ZvuRsdyzC](https://youtube.com/playlist?list=PLN36lrmhxOrg&si=H-dehm9ZvuRsdyzC)
   - **SV2 — Nguyễn Đình Vũ (7 video):** [https://youtube.com/playlist?list=PLQLN9ylExsoo&si=km_Apgv_ZN8RdSj_](https://youtube.com/playlist?list=PLQLN9ylExsoo&si=km_Apgv_ZN8RdSj_)
   - **SV3 — Trịnh Đình Tuấn (8 video):** [https://youtube.com/playlist?list=PLNBUrdfEyZeg&si=36Ls9oCDBsDkRV76](https://youtube.com/playlist?list=PLNBUrdfEyZeg&si=36Ls9oCDBsDkRV76)
