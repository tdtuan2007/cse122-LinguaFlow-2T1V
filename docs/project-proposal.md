# Đề xuất dự án — LinguaFlow (BTL-07 · CSE122)

- **Học phần:** Phát triển ứng dụng Web cơ bản (`CSE122-67ANM01`)
- **Đề tài:** `BTL-07` — LinguaFlow: Hệ thống hỗ trợ giảng dạy và học tập môn Ngoại ngữ (Tiếng Anh)
- **Nhóm thực hiện:** Nhóm `2T1V` (3 sinh viên)
- **Loại sản phẩm:** Ứng dụng Web Frontend đa trang, đa vai trò, CRUD qua Mock API (`JSON Server` + `LocalStorage` fallback), responsive, tương tác JavaScript; AI mô phỏng là tùy chọn nâng cao.

## 1. Ngữ cảnh
Tiếng Anh là môn nền tảng mọi sinh viên đều học, nhưng lớp đông, trình độ chênh lệch và thời lượng luyện nghe/nói trên lớp hạn chế. Giảng viên khó cá nhân hóa bài tập và theo dõi tiến độ từng sinh viên; người học thiếu công cụ ôn từ vựng lặp lại (spaced repetition) và luyện nghe chủ động có phản hồi tức thì ngoài giờ.

## 2. Phát biểu vấn đề (P1–P4)
- **P1:** Từ vựng khó nhớ vì học rời rạc, thiếu ôn lặp lại đúng thời điểm và thiếu ngữ cảnh/âm thanh.
- **P2:** Kỹ năng nghe khó rèn ngoài giờ vì thiếu bài nghe phân theo trình độ kèm transcript đối chiếu.
- **P3:** Giảng viên tốn thời gian chấm bài viết/nói thủ công, khó phát hiện sớm sinh viên yếu.
- **P4:** Sinh viên không có bức tranh tổng thể về tiến độ từ vựng, điểm quiz và kỹ năng cần cải thiện.

## 3. Mục tiêu dự án (O1–O7)
- **O1:** Biến bài toán dạy-học Tiếng Anh thành sản phẩm Web Frontend có hành trình người dùng rõ ràng.
- **O2:** Thiết kế đầy đủ giao diện cho 4 vai trò (Khách 3, Sinh viên 5, Giảng viên 5, Quản trị viên 3) + 7 màn hình dùng chung.
- **O3:** Hiện thực CRUD & trạng thái nghiệp vụ (Archive/Disable thay xóa cứng): chủ đề, bộ từ vựng, flashcard, bài nghe, quiz, giao bài, nộp bài, chấm phản hồi.
- **O4:** Dùng JavaScript/DOM cho lật flashcard 2 mặt, phát âm giả lập, đếm giờ quiz, tìm kiếm, lọc, form validation.
- **O5:** Xây dựng dữ liệu 10 thực thể qua `db.json` (JSON Server) + `LocalStorage` fallback cho deploy tĩnh.
- **O6:** (Tùy chọn nâng cao) Mô phỏng tối thiểu 3 ý tưởng AI ở Frontend sau khi hoàn thiện MVP.
- **O7:** Quản lý làm việc nhóm bài bản bằng Trello và Git/GitHub (nhánh `dev` / `feature/...`, Pull Request, Conventional Commits).

## 4. Bốn vai trò hệ thống
- **Khách (Visitor):** Xem giới thiệu khóa học, trải nghiệm thử flashcard/quiz mẫu không cần đăng nhập, đăng ký tài khoản.
- **Sinh viên (Student):** Theo dõi tiến độ/Streak, học flashcard 2 mặt kèm IPA, luyện nghe có transcript, làm quiz chấm ngay, nộp bài nói/viết & xem feedback.
- **Giảng viên (Teacher):** Xem tổng quan lớp học, quản lý bộ từ/flashcard, dựng bài nghe & quiz, giao bài, chấm điểm & phản hồi.
- **Quản trị viên (Admin):** Giám sát thống kê hệ thống, quản lý & vô hiệu hóa tài khoản, cấu hình chủ đề, cấp độ và loại bài luyện.

## 5. Bốn điểm nhấn truyền đạt kiến thức trực quan (Mục 11)
1. **Flashcard 2 mặt + IPA + Phát âm** (`student-flashcard.html`)
2. **Luyện nghe chủ động kèm Transcript đối chiếu** (`student-listening.html`)
3. **Trắc nghiệm Quiz chấm ngay kèm giải thích đáp án** (`student-quiz.html`)
4. **Bức tranh tiến độ trực quan & chuỗi ngày luyện Streak** (`student-dashboard.html`)
