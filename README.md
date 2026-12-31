# LinguaFlow — Hệ thống hỗ trợ giảng dạy và học tập môn Ngoại ngữ (Tiếng Anh)

> **Học phần:** Phát triển ứng dụng Web cơ bản (**CSE122**) — Lớp **CSE122-67ANM01**  
> **Đề tài:** **BTL-07** — LinguaFlow (Nhóm **2T1V**)  
> **Demo trực tuyến (GitHub Pages):** [https://tdtuan2007.github.io/cse122-LinguaFlow-2T1V/](https://tdtuan2007.github.io/cse122-LinguaFlow-2T1V/)  
> **Thiết kế Figma:** [LinguaFlow UI/UX (23 màn hình Desktop + Mobile + Prototype)](https://www.figma.com/design/pVTm83DFs2SxKKpZPptU0V/LinguaFlow-UI-UX)  
> **Quản lý công việc:** [Trello Board — CSE122 LinguaFlow Nhóm 2T1V](https://trello.com/b/UWqgk9EL/cse122-linguaflow-nhom-2t1v)  
> **Video OBS giải thích (YouTube Playlists):**  
> - **SV1 — Nguyễn Hoàng Tùng:** [Xem Playlist SV1 (8 video)](https://youtube.com/playlist?list=PLN36lrmhxOrg&si=H-dehm9ZvuRsdyzC)  
> - **SV2 — Nguyễn Đình Vũ:** [Xem Playlist SV2 (7 video)](https://youtube.com/playlist?list=PLQLN9ylExsoo&si=km_Apgv_ZN8RdSj_)  
> - **SV3 — Trịnh Đình Tuấn:** [Xem Playlist SV3 (8 video)](https://youtube.com/playlist?list=PLNBUrdfEyZeg&si=36Ls9oCDBsDkRV76)

---

## 1. Giới thiệu dự án

**LinguaFlow** là hệ thống Web Frontend hỗ trợ giảng dạy và học tập môn Ngoại ngữ (Tiếng Anh) ở bậc Đại học, được xây dựng theo định hướng đa trang (23 màn hình), đa vai trò (4 vai trò) và quản lý dữ liệu qua **Mock API** (`JSON Server` kết hợp tự động fallback sang `LocalStorage` từ `assets/data/seed.json` khi triển khai tĩnh trên GitHub Pages).

Hệ thống giúp:
- **Giảng viên** xây dựng học liệu trực quan (bộ flashcard từ vựng có tự sinh IPA, bài luyện nghe kèm transcript, bộ câu hỏi quiz, bài tập nói/viết), giao bài, nghe file Speaking MP3 thật và chấm phản hồi có trợ lý AI-2 hỗ trợ.
- **Sinh viên** ôn luyện từ vựng lặp lại bằng Flashcard 3D có trợ lý ngữ cảnh AI-1, luyện nghe chủ động theo cấp độ, làm trắc nghiệm có giải thích tức thì và theo dõi lộ trình ôn tập cá nhân hóa AI-3.
- **Quản trị viên** giám sát số liệu toàn hệ thống qua biểu đồ SVG, quản lý phân quyền/khóa mềm tài khoản và cấu hình danh mục chủ đề, thang CEFR A1–C2 & loại bài luyện.

---

## 2. Tài khoản Demo kiểm thử

Mật khẩu chung cho toàn bộ tài khoản demo: **`123456`**

| Vai trò | Email đăng nhập | Mật khẩu | Trạng thái | Trang đích & Hành vi kiểm thử |
| :--- | :--- | :---: | :---: | :--- |
| **Sinh viên (SV)** | `sv@linguaflow.edu.vn` | `123456` | `active` | `pages/student-dashboard.html` (Flashcard + **AI-1**, Nghe, Quiz, Nộp bài, **AI-3**) |
| **Giảng viên (GV)** | `gv@linguaflow.edu.vn` | `123456` | `active` | `pages/teacher-dashboard.html` (CRUD từ vựng/Nghe/Quiz, Giao bài, Chấm MP3 + **AI-2**) |
| **Quản trị viên** | `admin@linguaflow.edu.vn` | `123456` | `active` | `pages/admin-dashboard.html` (Thống kê 7 bảng, Khóa mềm User, Cấu hình 6 Chủ đề & CEFR) |
| **Tài khoản bị khóa** | `locked@linguaflow.edu.vn` | `123456` | `disabled` | Bị chặn đăng nhập ngay tại `pages/login.html` và hiển thị cảnh báo tài khoản bị khóa |

> **Kiểm tra nhanh phân quyền (`403`):** Đăng nhập bằng `sv@linguaflow.edu.vn`, sau đó nhập thẳng URL `pages/admin-dashboard.html` hoặc `pages/teacher-grading.html` → hệ thống lập tức chặn và chuyển hướng sang `pages/403.html`.

---

## 3. Tính năng chính

### Phân hệ theo 4 vai trò (16 màn hình nền tảng + 7 trang dùng chung = 23 màn hình)

| Vai trò | Số màn hình | Các tệp giao diện chính | Chức năng chính |
| :--- | :---: | :--- | :--- |
| **Khách** | 3 | `index.html`, `visitor-preview.html`, `register.html` | Xem giới thiệu khóa học, cấp độ; luyện thử flashcard/quiz mẫu; đăng ký tài khoản và chọn cấp độ đầu vào. |
| **Sinh viên** | 5 | `student-dashboard.html`, `student-flashcard.html`, `student-listening.html`, `student-quiz.html`, `student-submission.html` | Theo dõi tiến độ, Streak & **AI-3**; học flashcard 2 mặt & **AI-1**; luyện nghe điền từ + transcript; làm quiz chấm ngay; nộp bài nói/viết và xem phản hồi. |
| **Giảng viên** | 5 | `teacher-dashboard.html`, `teacher-vocab-manage.html`, `teacher-content-build.html`, `teacher-assignment.html`, `teacher-grading.html` | Tổng quan lớp học; CRUD chủ đề, bộ từ vựng, flashcard (tự sinh IPA, Archive); dựng bài nghe & quiz; giao bài và theo dõi hạn nộp; chấm điểm MP3 thật, Rubric & **AI-2**. |
| **Quản trị viên** | 3 | `admin-dashboard.html`, `admin-user-management.html`, `admin-config.html` | Thống kê người dùng/nội dung & nhật ký hệ thống; CRUD & khóa mềm tài khoản (chặn tự khóa mình); cấu hình 6 chủ đề, thang CEFR A1–C2 & 4 loại bài luyện. |
| **Dùng chung** | 7 | `login.html`, `forgot-password.html`, `profile.html`, `settings.html`, `notifications.html`, `403.html`, `404.html` | Đăng nhập phân luồng, khôi phục mật khẩu mô phỏng, hồ sơ cá nhân theo vai trò, cài đặt Sáng/Tối & cỡ chữ đồng bộ 23 trang, thông báo (Empty State) và trang lỗi 403/404. |

### 4 Điểm nhấn truyền đạt kiến thức trực quan (Mục 11)
1. **Flashcard từ vựng 2 mặt:** Lật thẻ 3D tương tác, hiển thị phiên âm IPA, đọc phát âm Web Speech API, phím tắt (`Space`, `←`, `→`), câu ví dụ ngữ cảnh và đánh dấu *Ghi nhớ / Cần ôn*.
2. **Luyện nghe chủ động kèm transcript:** Nghe audio mô phỏng theo trình độ, điền từ còn thiếu và bật/tắt transcript đối chiếu từng câu.
3. **Trắc nghiệm Quiz kèm giải thích tức thì:** Đếm giờ làm bài, chấm điểm ngay sau khi chọn/nộp, hiển thị giải thích rõ lý do đúng/sai.
4. **Bảng theo dõi tiến độ trực quan:** Biểu đồ tiến độ từ vựng 7 ngày, biểu đồ SVG điểm quiz theo tuần và chuỗi ngày luyện tập (*streak*).

### 3 Tính năng AI mở rộng đã hoàn thiện (`TASK-14` · JS Rule-Based ở Frontend)
Cả 3 tính năng đều tuân thủ đầy đủ chuỗi trải nghiệm 7 bước: **`Input → Validation → Processing → Result → Explanation → Accept / Edit / Reject → Save`**:
1. **AI-1 — Trợ lý Từ vựng theo ngữ cảnh** (`pages/student-flashcard.html` · SV1): Gợi ý câu ví dụ theo ngữ cảnh (Giao tiếp / Học thuật / Công việc), cách dùng, 3 từ đồng nghĩa kèm giải thích và lưu ghi chú trực tiếp vào thẻ.
2. **AI-2 — Trợ lý Chấm điểm sơ bộ bài Nói/Viết** (`pages/teacher-grading.html` · SV2): Phân tích độ dài, từ khóa chủ đề, lỗi phổ biến và đề xuất điểm tham khảo + nhận xét Rubric để giảng viên xác nhận/chỉnh sửa trước khi công bố.
3. **AI-3 — Lộ trình ôn tập cá nhân hóa** (`pages/student-dashboard.html` · SV1): Đọc dữ liệu thật từ danh sách từ *Cần ôn* (`flashcards`) và điểm Quiz (`quizResults`) để đề xuất bộ flashcard & kế hoạch 3 chặng ôn tập trong ngày, lưu vào `LocalStorage`.

---

## 4. Công nghệ, Kiểm thử & Quy trình

- **Frontend:** HTML5 ngữ nghĩa, CSS3 Design System (Education Teal `#0F766E` / Course Amber `#D97706`, Dark Mode, cỡ chữ lớn đồng bộ 23 trang, Responsive `1440 / 768 / 375px`), JavaScript ES6+ Modules (`js/api.js`, `js/main.js`, `js/modules/`).
- **Dữ liệu & Mock API:** `db.json` (10 thực thể: `users`, `topics`, `vocabSets`, `flashcards`, `listeningLessons`, `quizzes`, `quizResults`, `assignments`, `submissions`, `progressLogs`), `assets/data/seed.json` và `LocalStorage` fallback tự động.
- **Kết quả kiểm thử tích hợp (`TASK-15`):**
  - Hoàn thiện **23/23 màn hình**, **0 lỗi Console**, **0 lỗi đường dẫn 404**, **0 tràn ngang** ở cả 3 mốc `1440px / 768px / 375px`.
  - Đồng bộ hoàn toàn **Light/Dark Mode**, bảo vệ phân quyền `403`, chặn tài khoản khóa và liên thông dữ liệu Sinh viên nộp bài ↔ Giảng viên chấm bài.
- **Quản lý làm việc nhóm:** Luồng Git `main` ← `dev` ← `feature/SV1`, `feature/SV2`, `feature/SV3`; 100+ commits Conventional Commits, Pull Request review chéo và theo dõi tiến độ 18 task trên Trello.

---

## 5. Cấu trúc thư mục

```text
cse122-LinguaFlow-2T1V/
├── index.html                     # Trang chủ (Khách)
├── README.md
├── .gitignore
├── db.json                        # Dữ liệu giả lập 10 thực thể cho JSON Server
├── docs/
│   ├── project-proposal.md        # Phân tích 4 vấn đề, 7 mục tiêu, 4 vai trò
│   ├── screen-list.md             # Bảng kiểm kê 23 màn hình & Playlist Video OBS
│   ├── team-assignment.md         # Phân công nhóm 2T1V theo lát cắt dọc
│   └── ai-usage-report.md         # Báo cáo sử dụng công cụ AI minh bạch (Mục 14 & 21)
├── design/
│   ├── figma-link.txt             # Đường dẫn file Figma chính thức của nhóm
│   └── mockups/                   # 8 ảnh PNG bản mô phỏng xuất từ Figma
├── assets/
│   ├── audio/                     # File audio MP3 mẫu cho bài nộp Speaking
│   ├── data/seed.json             # Dữ liệu khởi tạo fallback cho LocalStorage
│   ├── icons/
│   └── images/
├── css/
│   ├── style.css                  # Design System token, Light/Dark Mode & UI components
│   └── responsive.css             # Responsive 1440 / 768 / 375px & style chuyên trang
├── js/
│   ├── api.js                     # Lớp CRUD Mock API (JSON Server + LocalStorage fallback)
│   ├── main.js                    # Phân quyền (requireRole), Toast, Loading/Empty/Error
│   └── modules/                   # 23 module JS (layout.js + logic từng màn hình)
└── pages/                         # 22 trang HTML theo 4 vai trò & dùng chung
```

---

## 6. Hướng dẫn cài đặt và chạy dự án

### Cách 1: Trải nghiệm trực tiếp trên GitHub Pages (không cần cài đặt)
Mở trình duyệt vào: **[https://tdtuan2007.github.io/cse122-LinguaFlow-2T1V/](https://tdtuan2007.github.io/cse122-LinguaFlow-2T1V/)**  
Ứng dụng tự động khởi tạo dữ liệu từ `assets/data/seed.json` và lưu mọi thao tác CRUD vào `LocalStorage`.

### Cách 2: Chạy Local trên máy (Static Server hoặc kèm JSON Server)
```bash
# 1. Clone kho mã nguồn
git clone https://github.com/tdtuan2007/cse122-LinguaFlow-2T1V.git
cd cse122-LinguaFlow-2T1V

# 2. (Tùy chọn) Bật Mock API ghi trực tiếp vào db.json
npx json-server --watch db.json --port 3000

# 3. Chạy máy chủ web tĩnh (hoặc dùng VS Code Live Server)
python -m http.server 5500 --bind 127.0.0.1
# Mở trình duyệt: http://127.0.0.1:5500/
```

---

## 7. Thành viên nhóm 2T1V

**Lớp:** `CSE122-67ANM01`

| STT | Họ và tên | Mã sinh viên | Vai trò trong nhóm | Nhánh Git | GitHub |
| :---: | :--- | :---: | :--- | :---: | :--- |
| 1 | **Trịnh Đình Tuấn** | `2551271232` | Nhóm trưởng (SV3 — Admin, Dùng chung & UI Kit) | `feature/SV3` | [@tdtuan2007](https://github.com/tdtuan2007) |
| 2 | **Nguyễn Đình Vũ** | `2551271240` | Thành viên (SV2 — Auth, Giảng viên, Mock API & AI-2) | `feature/SV2` | [@gegedq](https://github.com/gegedq) |
| 3 | **Nguyễn Hoàng Tùng** | `2551271233` | Thành viên (SV1 — Khách, Sinh viên, Responsive & AI-1/AI-3) | `feature/SV1` | [@HoangTung24](https://github.com/HoangTung24) |
