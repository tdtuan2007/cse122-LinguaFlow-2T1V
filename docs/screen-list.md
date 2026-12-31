# Bảng kiểm kê màn hình (Screen Inventory) — LinguaFlow (Nhóm 2T1V)

> **Nguyên tắc minh chứng (Mục 18):** Mỗi trang giao diện được phân công = **1 video OBS giảng giải riêng** (có mặt sinh viên, lời giới thiệu và giải thích code).  
> **Quy ước nhánh Git thực tế:** `main` ← `dev` ← `feature/SV1` (Tùng), `feature/SV2` (Vũ), `feature/SV3` (Tuấn).

## 1. 16 Màn hình nền tảng bắt buộc

| STT | Tên tệp HTML | Vai trò | Chức năng chính | CRUD | Phụ trách | Nhánh Git | Trạng thái (Figma / Code) | Video OBS |
| :-: | :--- | :--- | :--- | :-: | :--- | :--- | :-: | :--- |
| 01 | `index.html` | Khách | Trang chủ giới thiệu khóa, cấp độ, chủ đề nổi bật | R | SV1 — Nguyễn Hoàng Tùng | `feature/SV1` | Figma: Xong / Code: Xong | `SV1-01-index.mp4` |
| 02 | `pages/visitor-preview.html` | Khách | Học thử flashcard & quiz mẫu không cần đăng nhập | R | SV1 — Nguyễn Hoàng Tùng | `feature/SV1` | Figma: Xong / Code: Xong | `SV1-02-visitor-preview.mp4` |
| 03 | `pages/register.html` | Khách | Đăng ký tài khoản SV/GV, chọn cấp độ đầu vào | C | SV1 — Nguyễn Hoàng Tùng | `feature/SV1` | Figma: Xong / Code: Xong | `SV1-03-register.mp4` |
| 04 | `pages/student-dashboard.html` | Sinh viên | KPI từ đã học, điểm quiz, biểu đồ, Streak & **AI-3 Lộ trình ôn tập cá nhân** | R | SV1 — Nguyễn Hoàng Tùng | `feature/SV1` | Figma: Xong / Code: Xong | `SV1-04-student-dashboard.mp4` |
| 05 | `pages/student-flashcard.html` | Sinh viên | Flashcard 2 mặt 3D, IPA, phát âm, Ghi nhớ/Cần ôn & **AI-1 Từ vựng ngữ cảnh** | R/U | SV1 — Nguyễn Hoàng Tùng | `feature/SV1` | Figma: Xong / Code: Xong | `SV1-05-student-flashcard.mp4` |
| 06 | `pages/student-listening.html` | Sinh viên | Audio waveform, điền từ chỗ trống, bật/tắt Transcript | C/R | SV1 — Nguyễn Hoàng Tùng | `feature/SV1` | Figma: Xong / Code: Xong | `SV1-06-student-listening.mp4` |
| 07 | `pages/student-quiz.html` | Sinh viên | Trắc nghiệm đếm giờ, chấm ngay & giải thích đáp án | C/R | SV1 — Nguyễn Hoàng Tùng | `feature/SV1` | Figma: Xong / Code: Xong | `SV1-07-student-quiz.mp4` |
| 08 | `pages/student-submission.html` | Sinh viên | Nộp bài nói/viết theo bài giao, xem điểm & feedback | C/R | SV1 — Nguyễn Hoàng Tùng | `feature/SV1` | Figma: Xong / Code: Xong | `SV1-08-student-submission.mp4` |
| 09 | `pages/teacher-dashboard.html` | Giảng viên | Tổng quan lớp học, danh sách SV, điểm TB, lọc CEFR | R | SV2 — Nguyễn Đình Vũ | `feature/SV2` | Figma: Xong / Code: Xong | `SV2-01-teacher-dashboard.mp4` |
| 10 | `pages/teacher-vocab-manage.html` | Giảng viên | Quản lý chủ đề, bộ từ vựng, thẻ flashcard & tự sinh IPA | C/R/U/A | SV2 — Nguyễn Đình Vũ | `feature/SV2` | Figma: Xong / Code: Xong | `SV2-02-teacher-vocab-manage.mp4` |
| 11 | `pages/teacher-content-build.html` | Giảng viên | Dựng bài nghe (transcript, blanks) & bộ câu hỏi quiz | C/R/U/A | SV2 — Nguyễn Đình Vũ | `feature/SV2` | Figma: Xong / Code: Xong | `SV2-03-teacher-content-build.mp4` |
| 12 | `pages/teacher-assignment.html` | Giảng viên | Giao bài tập, đặt hạn nộp, đóng bài & theo dõi tiến độ nộp | C/R/U/A | SV2 — Nguyễn Đình Vũ | `feature/SV2` | Figma: Xong / Code: Xong | `SV2-04-teacher-assignment.mp4` |
| 13 | `pages/teacher-grading.html` | Giảng viên | Chấm bài nói (MP3 thật)/viết, Rubric & **AI-2 Chấm điểm sơ bộ** | R/U | SV2 — Nguyễn Đình Vũ | `feature/SV2` | Figma: Xong / Code: Xong | `SV2-05-teacher-grading.mp4` |
| 14 | `pages/admin-dashboard.html` | Quản trị viên | Thống kê 7 bảng, Donut SVG, biểu đồ 7 ngày & nhật ký hoạt động | R | SV3 — Trịnh Đình Tuấn | `feature/SV3` | Figma: Xong / Code: Xong | `SV3-01-admin-dashboard.mp4` |
| 15 | `pages/admin-user-management.html` | Quản trị viên | Tạo/sửa/khóa mềm tài khoản, chặn tự khóa Admin | C/R/U/A | SV3 — Trịnh Đình Tuấn | `feature/SV3` | Figma: Xong / Code: Xong | `SV3-02-admin-user-management.mp4` |
| 16 | `pages/admin-config.html` | Quản trị viên | Cấu hình 6 chủ đề (Archive), thang CEFR A1–C2 & 4 loại bài luyện | C/R/U/A | SV3 — Trịnh Đình Tuấn | `feature/SV3` | Figma: Xong / Code: Xong | `SV3-03-admin-config.mp4` |

*(Ghi chú CRUD: C = Tạo, R = Đọc, U = Sửa, A = Archive/Disable thay xóa cứng.)*

## 2. 7 Màn hình dùng chung

| STT | Tên tệp HTML | Chức năng chính | Phụ trách | Nhánh Git | Trạng thái (Figma / Code) | Video OBS |
| :-: | :--- | :--- | :--- | :--- | :-: | :--- |
| 17 | `pages/login.html` | Đăng nhập phân luồng 3 vai trò, chặn tài khoản khóa (`disabled`) | SV2 — Nguyễn Đình Vũ | `feature/SV2` | Figma: Xong / Code: Xong | `SV2-06-login.mp4` |
| 18 | `pages/forgot-password.html` | Quên mật khẩu & khôi phục mô phỏng | SV2 — Nguyễn Đình Vũ | `feature/SV2` | Figma: Xong / Code: Xong | `SV2-07-forgot-password.mp4` |
| 19 | `pages/profile.html` | Xem & cập nhật hồ sơ cá nhân (banner chỉ số theo 3 vai trò), đổi mật khẩu | SV3 — Trịnh Đình Tuấn | `feature/SV3` | Figma: Xong / Code: Xong | `SV3-04-profile.mp4` |
| 20 | `pages/settings.html` | Cài đặt Dark/Light Mode, cỡ chữ lớn, tốc độ âm thanh & mục tiêu đồng bộ 23 trang | SV3 — Trịnh Đình Tuấn | `feature/SV3` | Figma: Xong / Code: Xong | `SV3-05-settings.mp4` |
| 21 | `pages/notifications.html` | Thông báo bài giao, điểm chấm, nhắc Streak (có Empty State & khôi phục) | SV3 — Trịnh Đình Tuấn | `feature/SV3` | Figma: Xong / Code: Xong | `SV3-06-notifications.mp4` |
| 22 | `pages/403.html` | Trang báo lỗi không có quyền truy cập (Route Guard `requireRole`) | SV3 — Trịnh Đình Tuấn | `feature/SV3` | Figma: Xong / Code: Xong | `SV3-07-403.mp4` |
| 23 | `pages/404.html` | Trang báo lỗi không tìm thấy đường dẫn, tự ánh xạ nút quay về Dashboard | SV3 — Trịnh Đình Tuấn | `feature/SV3` | Figma: Xong / Code: Xong | `SV3-08-404.mp4` |

## 3. Danh sách phát Video OBS giải thích (YouTube Playlist — Mục 18)

| Thành viên | Số video | Danh sách phát YouTube |
| :--- | :---: | :--- |
| **SV1 — Nguyễn Hoàng Tùng** (`2551271233`) | 8 video (`SV1-01` → `SV1-08`) | [YouTube Playlist — SV1 Nguyễn Hoàng Tùng](https://youtube.com/playlist?list=PLN36lrmhxOrg&si=H-dehm9ZvuRsdyzC) |
| **SV2 — Nguyễn Đình Vũ** (`2551271240`) | 7 video (`SV2-01` → `SV2-07`) | [YouTube Playlist — SV2 Nguyễn Đình Vũ](https://youtube.com/playlist?list=PLQLN9ylExsoo&si=km_Apgv_ZN8RdSj_) |
| **SV3 — Trịnh Đình Tuấn** (`2551271232`) | 8 video (`SV3-01` → `SV3-08`) | [YouTube Playlist — SV3 Trịnh Đình Tuấn](https://youtube.com/playlist?list=PLNBUrdfEyZeg&si=36Ls9oCDBsDkRV76) |
