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
