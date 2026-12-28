# Phân công Nhóm 2T1V — CSE122-67ANM01 (LinguaFlow · BTL-07)

## 1. Danh sách thành viên & Phạm vi phụ trách (Mục 15)

| Mã | Họ và tên | MSSV | Vai trò | Màn hình phụ trách chính | Trách nhiệm chéo bắt buộc |
| :-: | :--- | :-: | :--- | :--- | :--- |
| **SV1** | Nguyễn Hoàng Tùng | `2551271233` | Thành viên | **Khách (3):** `index`, `visitor-preview`, `register`<br>**Sinh viên (5):** `student-dashboard`, `student-flashcard`, `student-listening`, `student-quiz`, `student-submission` | Một phần giao diện dùng chung & Responsive (`responsive.css`) |
| **SV2** | Nguyễn Đình Vũ | `2551271240` | Thành viên | **Giảng viên (5):** `teacher-dashboard`, `teacher-vocab-manage`, `teacher-content-build`, `teacher-assignment`, `teacher-grading`<br>**Auth (2):** `login`, `forgot-password` | JavaScript, dữ liệu mẫu (`db.json`), Mock API (`api.js`, `main.js`) & review PR logic JS |
| **SV3** | Trịnh Đình Tuấn | `2551271232` | **Nhóm trưởng** | **Quản trị viên (3):** `admin-dashboard`, `admin-user-management`, `admin-config`<br>**Dùng chung (5):** `profile`, `settings`, `notifications`, `403`, `404` | Hệ thống thiết kế (Design System `style.css`), điều hướng, nhất quán toàn dự án, tích hợp & phát hành (`dev` → `main`, Deploy) |

## 2. Nguyên tắc làm việc nhóm bắt buộc
- **Lát cắt dọc:** Mỗi thành viên tự hoàn thành đủ chuỗi `Figma → HTML → CSS → JavaScript → Mock API → Responsive → Nhánh Git → Commit → PR → Video OBS giảng giải` cho các màn hình mình phụ trách.
- **Quy trình Git:** `main` (chỉ nhận bản ổn định từ `dev`) ← `dev` (tích hợp chung) ← `feature/...` (nhánh tính năng cá nhân).
- **Conventional Commits:** Chỉ dùng `feat:`, `fix:`, `style:`, `refactor:`, `docs:`, `chore:`. Không dùng `update`, `done`, `final`, `fix code`.
- **Quản lý công việc:** Đồng bộ tiến độ trên bảng Trello (`TỒN ĐỌNG → CẦN LÀM → ĐANG LÀM → CHỜ DUYỆT → HOÀN THÀNH`) và hoàn tất toàn bộ trước hạn kết thúc môn **31/12/2026** (mốc nộp: **30/12/2026**).
