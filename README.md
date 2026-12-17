# LinguaFlow — Hệ thống hỗ trợ giảng dạy và học tập môn Ngoại ngữ (Tiếng Anh)

> **Học phần:** Phát triển ứng dụng Web cơ bản (**CSE122**) — Lớp **CSE122-67ANM01**  
> **Đề tài:** **BTL-07** — LinguaFlow (Nhóm **2T1V**)  
> **Thiết kế Figma:** [LinguaFlow UI/UX (23 màn hình Desktop + Mobile + Prototype)](https://www.figma.com/design/pVTm83DFs2SxKKpZPptU0V/LinguaFlow-UI-UX)  
> **Quản lý công việc:** [Trello Board — CSE122 LinguaFlow Nhóm 2T1V](https://trello.com/b/UWqgk9EL/cse122-linguaflow-nhom-2t1v)

---

## 1. Giới thiệu dự án

**LinguaFlow** là hệ thống Web Frontend hỗ trợ giảng dạy và học tập môn Ngoại ngữ (Tiếng Anh) ở bậc Đại học, được xây dựng theo định hướng nhiều trang, nhiều vai trò người dùng và quản lý dữ liệu qua **Mock API** (`JSON Server` kết hợp fallback `LocalStorage` từ `assets/data/seed.json`).

Hệ thống giúp:
- **Giảng viên** xây dựng học liệu trực quan (bộ flashcard từ vựng, bài luyện nghe kèm transcript, bộ câu hỏi quiz, bài tập nói/viết), giao bài và chấm phản hồi cho sinh viên.
- **Sinh viên** tiếp thu kiến thức sinh động, chủ động ôn luyện từ vựng lặp lại, luyện nghe theo cấp độ, làm trắc nghiệm có giải thích ngay và theo dõi tiến độ học tập cá nhân.

---

## 2. Tính năng chính

### Phân hệ theo 4 vai trò (16 màn hình nền tảng + 7 trang dùng chung)

| Vai trò | Số màn hình | Các tệp giao diện chính | Chức năng chính |
| :--- | :---: | :--- | :--- |
| **Khách** | 3 | `index.html`, `visitor-preview.html`, `register.html` | Xem giới thiệu khóa học, cấp độ; luyện thử flashcard/quiz mẫu; đăng ký tài khoản và chọn cấp độ đầu vào. |
| **Sinh viên** | 5 | `student-dashboard.html`, `student-flashcard.html`, `student-listening.html`, `student-quiz.html`, `student-submission.html` | Theo dõi tiến độ và streak; học flashcard 2 mặt; luyện nghe điền từ + transcript; làm quiz chấm ngay; nộp bài nói/viết và xem phản hồi. |
| **Giảng viên** | 5 | `teacher-dashboard.html`, `teacher-vocab-manage.html`, `teacher-content-build.html`, `teacher-assignment.html`, `teacher-grading.html` | Xem tổng quan lớp học; CRUD chủ đề, bộ từ vựng, flashcard; dựng bài nghe & quiz; giao bài và theo dõi hạn nộp; chấm điểm và phản hồi bài nộp. |
| **Quản trị viên** | 3 | `admin-dashboard.html`, `admin-user-management.html`, `admin-config.html` | Thống kê người dùng/nội dung toàn hệ thống; CRUD & phân quyền tài khoản; cấu hình chủ đề, cấp độ khóa học, loại bài luyện. |
| **Dùng chung** | 7 | `login.html`, `forgot-password.html`, `profile.html`, `settings.html`, `notifications.html`, `403.html`, `404.html` | Đăng nhập phân luồng, khôi phục mật khẩu mô phỏng, quản lý hồ sơ, cài đặt, thông báo và trang lỗi phân quyền. |

### 4 Điểm nhấn truyền đạt kiến thức trực quan (Mục 11)
1. **Flashcard từ vựng 2 mặt:** Lật thẻ tương tác, hiển thị phiên âm IPA, nút nghe phát âm, câu ví dụ theo ngữ cảnh và đánh dấu trạng thái *Ghi nhớ / Cần ôn*.
2. **Luyện nghe chủ động kèm transcript:** Nghe audio mô phỏng theo trình độ, điền từ còn thiếu và bật transcript để đối chiếu từng câu.
3. **Trắc nghiệm Quiz kèm giải thích tức thì:** Chấm điểm ngay sau khi chọn đáp án, giải thích rõ lý do đúng/sai để củng cố ngữ pháp và từ vựng.
4. **Bảng theo dõi tiến độ trực quan:** Biểu đồ tiến độ từ vựng, điểm quiz theo tuần và chuỗi ngày luyện tập (*streak*).

### Định hướng tính năng AI mở rộng (tùy chọn nâng cao)
- **AI Từ vựng theo ngữ cảnh:** Gợi ý câu ví dụ, cách dùng và từ đồng nghĩa cho từ vựng trên flashcard.
- **AI Chấm điểm sơ bộ bài nói/viết:** Gợi ý nhận xét và điểm tham khảo để giảng viên kiểm tra, chỉnh sửa trước khi công bố.
- **AI Lộ trình ôn tập cá nhân:** Đề xuất bộ flashcard cần ôn hôm nay dựa trên các từ đánh dấu *Cần ôn* và kết quả quiz.

---

## 3. Công nghệ & Quy trình sử dụng

- **Frontend:** HTML5 ngữ nghĩa (Semantic HTML), CSS3 (Design System Education Teal `#0F766E` / Course Amber `#D97706`, Responsive Web Design), JavaScript ES6+ (`js/api.js`, `js/main.js`, `js/modules/`).
- **Dữ liệu & Mock API:** `db.json` (10 thực thể: `users`, `topics`, `vocabSets`, `flashcards`, `listeningLessons`, `quizzes`, `quizResults`, `assignments`, `submissions`, `progressLogs`), `assets/data/seed.json` và `LocalStorage` fallback tự động khi không chạy JSON Server.
- **Quản lý công việc & Thiết kế:**
  - **Git / GitHub:** Luồng nhánh `main` ← `dev` ← `feature/SV1`, `feature/SV2`, `feature/SV3`; Pull Request review chéo và Conventional Commits (`feat:`, `fix:`, `style:`, `refactor:`, `docs:`, `chore:`).
  - **Figma:** Đầy đủ Sitemap, User Flow 4 vai trò, Wireframe, UI Kit (Variables + Text Styles), 23 màn hình Desktop & Mobile, 6 trạng thái UI và Prototype.
  - **Trello:** Quản lý tiến độ 18 task theo mốc hoàn thành trước `29/12/2026`.

---

## 4. Cấu trúc thư mục (trên nhánh `dev`)

```text
cse122-LinguaFlow-2T1V/
├── README.md
├── .gitignore
├── db.json                        # Dữ liệu giả lập 10 thực thể cho JSON Server
├── docs/
│   ├── project-proposal.md        # Phân tích 4 vấn đề, 7 mục tiêu, 4 vai trò
│   ├── screen-list.md             # Bảng kiểm kê 23 màn hình & quy ước Video OBS
│   ├── team-assignment.md         # Phân công nhóm 2T1V theo lát cắt dọc
│   └── ai-usage-report.md         # Báo cáo sử dụng công cụ AI minh bạch
├── design/
│   ├── figma-link.txt             # Đường dẫn file Figma chính thức của nhóm
│   └── mockups/                   # Ảnh PNG bản mô phỏng xuất từ Figma
├── assets/
│   ├── data/seed.json             # Dữ liệu khởi tạo fallback cho LocalStorage
│   ├── icons/
│   └── images/
├── css/                           # Hệ thống CSS dùng chung (style.css, responsive.css)
├── js/
│   ├── api.js                     # Lớp CRUD Mock API (JSON Server + LocalStorage fallback)
│   ├── main.js                    # Tiện ích phân quyền (requireRole), toast, UI states
│   └── modules/                   # Logic JavaScript theo từng màn hình
└── pages/                         # 23 trang HTML theo vai trò & dùng chung
```

---

## 5. Hướng dẫn cài đặt và chạy dự án

### Bước 1: Clone kho mã nguồn & chuyển sang nhánh `dev`
```bash
git clone https://github.com/tdtuan2007/cse122-LinguaFlow-2T1V.git
cd cse122-LinguaFlow-2T1V
git checkout dev
```

### Bước 2: Khởi chạy Mock API bằng JSON Server (tùy chọn — nếu không chạy, app tự dùng `LocalStorage`)
```bash
npx json-server --watch db.json --port 3000
```

### Bước 3: Mở giao diện Web bằng Live Server (VS Code)
- Cài tiện ích **Live Server** trong VS Code, bấm chuột phải vào `index.html` → **Open with Live Server** (mặc định `http://127.0.0.1:5500`).

---

## 6. Thành viên nhóm 2T1V

**Lớp:** `CSE122-67ANM01`

| STT | Họ và tên | Mã sinh viên | Vai trò trong nhóm | Nhánh Git | GitHub |
| :---: | :--- | :---: | :--- | :---: | :--- |
| 1 | **Trịnh Đình Tuấn** | `2551271232` | Nhóm trưởng (SV3 — Admin, Dùng chung & UI Kit) | `feature/SV3` | [@tdtuan2007](https://github.com/tdtuan2007) |
| 2 | **Nguyễn Đình Vũ** | `2551271240` | Thành viên (SV2 — Auth, Giảng viên & Mock API) | `feature/SV2` | [@gegedq](https://github.com/gegedq) |
| 3 | **Nguyễn Hoàng Tùng** | `2551271233` | Thành viên (SV1 — Khách, Sinh viên & Responsive) | `feature/SV1` | [@HoangTung24](https://github.com/HoangTung24) |
