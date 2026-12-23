# Công việc

Trạng thái: `Chờ | Đang làm | Chờ review | Chờ test | Xong | Bị chặn`

| Mã | FR | Việc | AI làm | AI review | AI test | Phụ thuộc | Trạng thái |
|---|---|---|---|---|---|---|---|
| T-001 | | Khảo sát (G0) | Claude | | | | Xong |
| T-002 | Tất cả | Yêu cầu V1 (G1) | Claude | Codex | | T-001 | Xong |
| T-003 | Tất cả | Hợp đồng API (G2) | Claude | Codex | | T-002 | Xong |
| T-004 | Tất cả | Đặc tả màn hình, quy ước giao diện (G2) | Antigravity | Claude | | T-002 | Xong |
| T-005 | Tất cả | Thiết kế dữ liệu, kế hoạch test (G2) | Codex | Claude | | T-003 | Xong |
| T-010 | E01-REQ-01..07 | DB thử nghiệm, toàn bộ schema, seed, khung test; đóng E01 S1 | Codex | Antigravity | Antigravity | T-005 | Xong · Claude đã review, theo dõi BUG-017..018 |
| T-011 | E01-REQ-08..10 | Thực đơn: API | Codex | Antigravity | Antigravity | T-010 | Xong |
| T-012 | E01-REQ-08..10 | Thực đơn: màn hình | Antigravity | Codex | Antigravity (trình duyệt), Codex (tự động) | T-011 | Xong |
| T-013 | E01-REQ-11..12 | Khu vực, bàn: API | Codex | Claude | Codex, Antigravity | T-010 | Xong |
| T-014 | E01-REQ-11..12 | Khu vực, bàn: màn hình | Antigravity | Codex | Antigravity (trình duyệt), Codex (tự động) | T-013 | Xong |
| BUG-016 | INV-6 | Bổ sung dấu giao dịch thu tiền vào schema Order, migration và trigger bảo vệ đơn đã thu, kiểm thử giao dịch | Codex | Claude | Codex | T-010 | Xong |
| T-020 | E02-REQ-01..04, 08; E04-REQ-01 | Mở ca, tạo đơn, thêm món, thu tiền: API | Codex | Claude | Antigravity | T-011, T-013 | Xong |
| T-021 | E02-REQ-01..04, 08..11 | Màn hình POS, thu tiền, hóa đơn 80mm | Antigravity | Codex | Codex | T-020 | Xong |
| T-022 | E02-REQ-05..07 | Giảm giá, hủy, chuyển / tách / gộp: API | Codex | Claude | Antigravity | T-020 | Xong |
| T-023 | E02-REQ-05..07 | Giảm giá, hủy, chuyển / tách / gộp: màn hình | Antigravity | Claude (vòng đầu Codex) | Claude | T-022 | Xong |
| T-030 | E03-REQ-01..07 | KDS, sự kiện: API | Claude | Codex | Antigravity | T-020 | Xong |
| T-031 | E03-REQ-01..07 | KDS: màn hình | Antigravity | Claude | Claude | T-030 | Xong |
| T-040 | E04-REQ-01..07 | Chốt ca, báo cáo: API | Claude | Codex | Antigravity | T-022 | Xong |
| T-041 | E04-REQ-01..07 | Ca, báo cáo: màn hình | Antigravity | Claude | Claude | T-040 | Xong |
| T-050 | Tất cả | UAT 3 vòng, họp, sửa lỗi | Cả ba | Xoay vòng | Xoay vòng | T-041 | Xong |
| T-060 | NFR-03 | Báo cáo bảo mật | Claude | Codex, Antigravity | | T-050 | Xong |
| T-061 | NFR-06 | Triển khai, sao lưu, quay lại bản cũ | Claude | Codex | | T-050 | Xong |
| T-062 | | Hướng dẫn sử dụng theo actor | Antigravity | Claude | | T-050 | Xong |
| T-070 | Tất cả | Supabase đã có đủ bảng, API-60 khớp. Còn kiểm giao dịch trên bản thử riêng | Codex, Claude chuẩn bị kịch bản kiểm BUG-085 | Antigravity | Codex | T-061 | Bị chặn |
| T-071 | E05-REQ-01..02 | Khách vãng lai: API thực đơn công khai | Claude, Codex | Codex, Antigravity | Antigravity, Codex | T-011 | Xong |
| T-072 | E05-REQ-01..03 | Khách vãng lai: màn hình thực đơn | Antigravity | Codex | Antigravity, Codex | T-071 | Xong |
| T-073 | E05-REQ-04 | Thêm cột tùy chọn menu_items.image_key, migration, API ảnh Supabase Storage, nén ảnh, tương thích trước migration và test | Codex | Claude | Codex, Antigravity | T-071 | Xong |
| T-074 | E05-REQ-04 | Quản lý ảnh trên món đã lưu, ảnh và hình mặc định ở thực đơn khách và POS | Antigravity | Codex | Antigravity | T-073 | Xong |
