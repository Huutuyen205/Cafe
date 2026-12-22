# Quyết định

Các dòng "Claude (Assumption)" do AI tự chọn theo lệnh "không hỏi" của Hoàng ngày 2026-12-22. Hoàng có thể đổi bất kỳ dòng nào.

| Mã | Ngày | Vấn đề | Các phương án | Quyết định | Lý do | Người quyết |
|---|---|---|---|---|---|---|
| DEC-001 | 2026-12-22 | Dừng ở cổng duyệt | Dừng / đi tiếp | Đi tiếp, tự kiểm tra và ghi `BAO-CAO.md` | Lệnh trực tiếp | Hoàng |
| DEC-002 | 2026-12-22 | PRD và tài liệu cũ mâu thuẫn | Theo cũ / theo PRD | Theo PRD 15/12 vì mới hơn | Bảng ở mục 1 `docs/yeu-cau/YEU-CAU-V1.md` | Claude (Assumption) |
| DEC-003 | 2026-12-22 | Không có `.env`, không có database thử nghiệm được xác nhận | Dùng Supabase / PostgreSQL cục bộ | PostgreSQL chạy trong workspace (`embedded-postgres`, thư mục `.local-db/`), dữ liệu giả | Không đụng Supabase; cần PostgreSQL thật để test khóa và trigger | Claude (Assumption) |
| DEC-004 | 2026-12-22 | Thư viện mới | Tự viết / dùng thư viện miễn phí | Cho phép `embedded-postgres`, `@playwright/test` (chỉ khi phát triển) và `qrcode` (vẽ VietQR) | Miễn phí, mã nguồn mở. Playwright đã có trong Spine | Claude (Assumption) |
| DEC-005 | 2026-12-22 | Trạng thái bàn | Lưu cột / suy ra từ đơn | Suy ra từ đơn `SUBMITTED` | Không bao giờ lệch giữa bàn và đơn | Claude (Assumption) |
| DEC-006 | 2026-12-22 | Đơn nguồn sau khi gộp | `VOIDED` / `MERGED` | Thêm `MERGED` | Không làm sai báo cáo đơn hủy | Claude (Assumption) |
| DEC-007 | 2026-12-22 | Hoàn tiền đơn đã thu | Làm / chưa làm | Chưa làm ở V1 | PRD không nêu | Claude (Assumption) |
| DEC-008 | 2026-12-22 | Giải trình lệch két | Trước khi đóng / sau khi đóng | Đóng trước, giải trình sau, chưa giải trình thì chưa mở ca mới | Giữ đúng tính "mù": không sửa được số đếm sau khi biết sổ sách | Claude (Assumption) |
| DEC-009 | 2026-12-22 | Khoản thu của bàn bàn giao | Ca tạo đơn / ca thu tiền | Ca thu tiền | Tiền nằm trong két của ca thu | Claude (Assumption) |
| DEC-010 | 2026-12-22 | `embedded-postgres` chỉ có bản gắn nhãn beta | Dùng / tìm cách khác | Dùng `17.12.0-beta.19`, ghim phiên bản, chỉ để test | Máy chủ bên trong là PostgreSQL 17.12 chính thức | Claude (Assumption) |
| DEC-011 | 2026-12-22 | Tách / gộp đơn đang giảm giá | Chia giảm giá / gỡ và duyệt lại | Gỡ, duyệt lại; bảo toàn tạm tính | Không chuyển được phần duyệt sang đơn khác | Claude (Assumption) |
| DEC-012 | 2026-12-22 | Mức "mù" khi chốt ca | Ẩn số sổ sách / chặn cả xem đơn đã thu | Chỉ ẩn số sổ sách và chênh lệch | Thu ngân cần xem đơn để in lại. Thu ngân cố ý vẫn có thể tự cộng | Claude (Assumption) |
| DEC-013 | 2026-12-22 | Chu kỳ polling KDS | 2 giây / 1,5 giây | 1,5 giây | 2 giây cộng độ trễ mạng sẽ vượt mục tiêu ≤ 2 giây | Claude (Assumption) |
| DEC-014 | 2026-12-22 | Vai database riêng cho ứng dụng | Có / không | Không ở V1 | Đơn giản, khớp cách Supabase đang cấu hình | Claude (Assumption) |
| DEC-015 | 2026-12-22 | Mã món chưa có mẫu cụ thể | Cho mọi ký tự / giới hạn ký tự | Chữ Latin A–Z, số, gạch nối và gạch dưới. Bỏ khoảng trắng hai đầu, đổi sang chữ hoa | Khớp dữ liệu mẫu và ràng buộc viết hoa | Codex (Assumption) |
| DEC-016 | 2026-12-22 | Sửa một phần thực đơn | Thay toàn bộ / chỉ cập nhật trường gửi lên | PATCH giữ nguyên trường không gửi. Khi gửi sizes, ngừng dùng cỡ bị bỏ, dùng lại id cũ để mở lại | Tránh mất kích cỡ khi chỉ đổi giá hoặc trạng thái | Codex (Assumption) |
| DEC-017 | 2026-12-22 | Phạm vi xem thực đơn | Hiện mọi trạng thái / lọc theo mục đích | Mặc định ẩn nhóm HIDDEN, món ARCHIVED, cỡ INACTIVE. Vẫn hiện món và topping hết hàng. Quản trị dùng includeArchived=1 để xem đủ | Phù hợp SCR-05 và SCR-06 | Codex (Assumption) |
| DEC-018 | 2026-12-22 | Điều hướng quản trị | Hiện tất cả / chỉ hiện trang đã có | Hiện thực đơn, nhân sự, POS, KDS. Bổ sung trang khác khi triển khai | Tránh liên kết hỏng | Codex (Assumption) |
| DEC-019 | 2026-12-22 | Mở lại kích cỡ | Tạo mới / giữ id | Gửi lại id và trạng thái ACTIVE khi mở lại. Nếu sửa danh sách, gửi đủ cả cỡ ngừng dùng với INACTIVE | Khớp DEC-016 và giữ lịch sử | Codex (Assumption) |
