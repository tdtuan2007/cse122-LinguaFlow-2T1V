# LinguaFlow — Hệ thống hỗ trợ giảng dạy và học tập môn Ngoại ngữ (Tiếng Anh)

> **Học phần:** Phát triển ứng dụng Web cơ bản (**CSE122**) — Lớp **CSE122-67ANM01**  
> **Đề tài:** **BTL-07** — LinguaFlow (Nhóm **2T1V**)

---

## 1. Giới thiệu dự án

**LinguaFlow** là hệ thống Web Frontend hỗ trợ giảng dạy và học tập môn Ngoại ngữ (Tiếng Anh) ở bậc Đại học, được xây dựng theo định hướng nhiều trang, nhiều vai trò người dùng và quản lý dữ liệu qua **Mock API** (`JSON Server` / `MockAPI` / `LocalStorage`).

Hệ thống giúp:
- **Giảng viên** xây dựng học liệu trực quan (bộ flashcard từ vựng, bài luyện nghe kèm transcript, bộ câu hỏi quiz, bài tập nói/viết), giao bài và chấm phản hồi cho sinh viên.
- **Sinh viên** tiếp thu kiến thức sinh động, chủ động ôn luyện từ vựng lặp lại, luyện nghe theo cấp độ, làm trắc nghiệm có giải thích ngay và theo dõi tiến độ học tập cá nhân.

---

## 2. Tính năng chính

### Phân hệ theo 4 vai trò (16 màn hình nền tảng)

| Vai trò | Số màn hình | Các tệp giao diện chính | Chức năng chính |
| :--- | :---: | :--- | :--- |
| **Khách** | 3 | `index.html`, `visitor-preview.html`, `register.html` | Xem giới thiệu khóa học, cấp độ; luyện thử flashcard/quiz mẫu; đăng ký tài khoản và chọn cấp độ đầu vào. |
| **Sinh viên** | 5 | `student-dashboard.html`, `student-flashcard.html`, `student-listening.html`, `student-quiz.html`, `student-submission.html` | Theo dõi tiến độ và streak; học flashcard 2 mặt; luyện nghe điền từ + transcript; làm quiz chấm ngay; nộp bài nói/viết và xem phản hồi. |
| **Giảng viên** | 5 | `teacher-dashboard.html`, `teacher-vocab-manage.html`, `teacher-content-build.html`, `teacher-assignment.html`, `teacher-grading.html` | Xem tổng quan lớp học; CRUD chủ đề, bộ từ vựng, flashcard; dựng bài nghe & quiz; giao bài và theo dõi hạn nộp; chấm điểm và phản hồi bài nộp. |
| **Quản trị viên** | 3 | `admin-dashboard.html`, `admin-user-management.html`, `admin-config.html` | Thống kê người dùng/nội dung toàn hệ thống; CRUD & phân quyền tài khoản; cấu hình chủ đề, cấp độ khóa học, loại bài luyện. |

*(Cùng các màn hình dùng chung dự kiến như `login.html`, `forgot-password.html`, `profile.html`, `settings.html`, `notifications.html`, `403.html`, `404.html`.)*

### Điểm nhấn truyền đạt kiến thức trực quan
1. **Flashcard từ vựng 2 mặt:** Lật thẻ tương tác, hiển thị phiên âm IPA, nút nghe phát âm, câu ví dụ theo ngữ cảnh và đánh dấu trạng thái *Ghi nhớ / Cần ôn*.
2. **Luyện nghe chủ động kèm transcript:** Nghe audio mô phỏng theo trình độ, điền từ còn thiếu và bật transcript để đối chiếu từng câu.
3. **Trắc nghiệm Quiz kèm giải thích tức thì:** Chấm điểm ngay sau khi chọn đáp án, giải thích rõ lý do đúng/sai để củng cố ngữ pháp và từ vựng.
4. **Bảng theo dõi tiến độ trực quan:** Biểu đồ tiến độ từ vựng, điểm quiz theo tuần và chuỗi ngày luyện tập (*streak*).

### Định hướng tính năng AI mở rộng (tùy chọn nâng cao)
- **AI Từ vựng theo ngữ cảnh:** Gợi ý câu ví dụ, cách dùng và từ đồng nghĩa cho từ vựng trên flashcard.
- **AI Chấm điểm sơ bộ bài nói/viết:** Gợi ý nhận xét và điểm tham khảo để giảng viên kiểm tra, chỉnh sửa trước khi công bố.
- **AI Lộ trình ôn tập cá nhân:** Đề xuất bộ flashcard cần ôn hôm nay dựa trên các từ đánh dấu *Cần ôn* và kết quả quiz.

---

## 3. Công nghệ sử dụng

> **Lưu ý trạng thái hiện tại:** Kho mã nguồn hiện mới được khởi tạo (`Initial commit`) và **chưa có mã nguồn ứng dụng hay tệp cấu hình cài đặt**. Các công nghệ dưới đây phản ánh định hướng kỹ thuật của đề tài **BTL-07 (CSE122)**:

- **Frontend:** HTML5 ngữ nghĩa (Semantic HTML), CSS3 (Responsive Web Design), JavaScript (xử lý DOM, sự kiện, biểu mẫu, validation và tương tác học liệu).
- **Dữ liệu & Mock API:** JSON (`db.json`), `LocalStorage`, `JSON Server` / `MockAPI` (quản lý các thực thể: `users`, `topics`, `vocabSets`, `flashcards`, `listeningLessons`, `quizzes`, `quizResults`, `assignments`, `submissions`, `progressLogs`).
- **Quản lý công việc & Thiết kế:** Git / GitHub (nhánh `main`, `dev`, `feature/...`, Pull Request, Conventional Commits), Figma / Canva, Trello / Jira / Notion.

---

## 4. Cấu trúc thư mục

### Cấu trúc thực tế hiện tại trong repository
```text
cse122-LinguaFlow-2T1V/
└── README.md
```

### Cấu trúc dự kiến khi triển khai mã nguồn
```text
cse122-LinguaFlow-2T1V/
├── README.md
├── docs/          # Tài liệu đề xuất, bảng kiểm kê màn hình, phân công nhóm, báo cáo sử dụng AI
├── design/        # Liên kết Figma/Canva và bản mô phỏng giao diện (mockups)
├── pages/         # Các trang HTML theo từng vai trò (Khách, Sinh viên, Giảng viên, Quản trị viên)
├── assets/        # Hình ảnh, biểu tượng, dữ liệu mẫu
├── css/           # style.css, responsive.css
├── js/            # main.js, api.js và các module chức năng
└── db.json        # Dữ liệu giả lập cho Mock API (JSON Server / MockAPI)
```

---

## 5. Hướng dẫn cài đặt và chạy dự án

> **Trạng thái hiện tại:** Repository chưa có mã nguồn và chưa có tệp cấu hình (`package.json`, `requirements.txt`, ...). Hướng dẫn cài đặt chi tiết (chạy web tĩnh / Live Server và khởi chạy Mock API với `db.json`) sẽ được cập nhật khi nhóm hoàn thiện và đẩy mã nguồn lên kho lưu trữ.

Hiện tại, bạn có thể clone repository về máy bằng lệnh:

```bash
git clone https://github.com/tdtuan2007/cse122-LinguaFlow-2T1V.git
cd cse122-LinguaFlow-2T1V
```

---

## 6. Thành viên nhóm 2T1V

**Lớp:** `CSE122-67ANM01`

| STT | Họ và tên | Mã sinh viên | Vai trò trong nhóm | GitHub |
| :---: | :--- | :---: | :--- | :--- |
| 1 | **Trịnh Đình Tuấn** | `2551271232` | Nhóm trưởng | [@tdtuan2007](https://github.com/tdtuan2007) |
| 2 | **Nguyễn Đình Vũ** | `2551271240` | Thành viên | [@gegedq](https://github.com/gegedq) |
| 3 | **Nguyễn Hoàng Tùng** | `2551271233` | Thành viên | [@HoangTung24](https://github.com/HoangTung24) |
