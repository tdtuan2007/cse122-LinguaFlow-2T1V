# Báo cáo sử dụng công cụ AI (AI Usage Disclosure) — Nhóm 2T1V

> Tuân thủ Mục 14 & Mục 21 đề tài BTL-07: Khai báo trung thực mọi công cụ AI đã sử dụng, không nộp mã nguồn AI sinh mà sinh viên chưa hiểu hoặc chưa kiểm chứng.

## 1. Công cụ AI đã sử dụng
- *(Cập nhật: ChatGPT / Gemini / Claude / GitHub Copilot / ...)*

## 2. Bảng ghi nhận chi tiết theo thành viên

| Thành viên | Công cụ AI | Prompt chính đã dùng | Phần AI sinh ra | Phần sinh viên tự viết / chỉnh sửa | Lỗi gặp phải & Cách kiểm chứng | Điều học được |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| SV1 — Nguyễn Hoàng Tùng | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* |
| SV2 — Nguyễn Đình Vũ | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* |
| SV3 — Trịnh Đình Tuấn | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* | *(Cập nhật)* |

## 3. Phân định rõ tính năng Mock vs Thật
- **Dữ liệu & API:** Dùng `db.json` với JSON Server ở local và fallback `LocalStorage` + `assets/data/seed.json` khi deploy tĩnh (Mock API).
- **Âm thanh phát âm:** Dùng Web Speech API (`window.speechSynthesis`) có sẵn của trình duyệt (thật trên trình duyệt) và trình phát audio mô phỏng cho bài nghe/nói.
- **Tính năng AI (nếu triển khai ở `TASK-14`):** Mô phỏng bằng JavaScript rule-based + dữ liệu JSON mẫu, không gọi API LLM trả phí.
