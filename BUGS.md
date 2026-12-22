# Lỗi

| Mã | FR | Actor | Các bước gây lỗi | Mong đợi | Thực tế | Mức | Người tìm | Người sửa | Người kiểm tra | Vòng | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-001 | E01-REQ-07 | C | Gửi nhiều PIN sai cùng lúc | Khóa sau 5 lần | Bộ đếm đọc ngoài giao dịch, bị ghi đè (đã tái hiện trước sửa) | Nghiêm trọng | Codex | Codex | Claude | 1 | Chờ kiểm tra |
| BUG-002 | E01-REQ-05 | O | Hai chủ quán bị hạ quyền cùng lúc | Luôn còn 1 chủ quán | Đếm chủ quán ngoài giao dịch (đã tái hiện trước sửa) | Nghiêm trọng | Codex | Codex | Claude | 1 | Chờ kiểm tra |
| BUG-003 | E01-REQ-01 | | Chạy lại `npm run db:seed` | Không đổi tài khoản đã có | Ghi đè mật khẩu, PIN và mở lại tài khoản bị khóa; mật khẩu mặc định nằm trong code | Nghiêm trọng | Codex | Codex | Claude | 1 | Chờ kiểm tra |
| BUG-004 | E01-REQ-04 | Tất cả | Thử sai mật khẩu liên tục | Khóa 5 phút sau 5 lần | Không giới hạn | Cao | Codex | Codex | Claude | 1 | Chờ kiểm tra |
| BUG-005 | E01-REQ-03 | Tất cả | Dùng app hơn 1 giờ mà không gọi `/auth/me` | Phiên trượt đủ 12 giờ | Database gia hạn nhưng cookie thì không | Cao | Codex | Codex | Claude | 1 | Chờ kiểm tra |
| BUG-006 | E01-REQ-05 | M | Xem danh sách nhân sự | Chỉ thấy Thu ngân, Pha chế | Thấy cả Chủ quán, Quản lý | Cao | Codex | Codex | Claude | 1 | Chờ kiểm tra |
| BUG-007 | NFR-03 | Tất cả | Gửi JSON hỏng; tạo trùng tên đăng nhập cùng lúc | 400; 409 | 500 | Trung bình | Codex | Codex | Claude | 1 | Chờ kiểm tra |
| BUG-008 | E01-REQ-05 | O M | Đổi mật khẩu hoặc vai trò nhân sự | Phiên cũ bị thu hồi | Chỉ thu hồi khi khóa tài khoản | Cao | Codex | Codex | Claude | 1 | Chờ kiểm tra |
| BUG-009 | E02-REQ-02 | C | Gửi lại cùng khóa, đổi thời điểm tạo nháp 1 ms | 409 | Nhận lại 201 | Cao | Antigravity | Codex | Antigravity | 1 | Đóng |
| BUG-010 | E03-REQ-02, E03-REQ-07 | DB | Cập nhật món đã thu từ chờ sang xong, sửa mốc nhận | Chặn đổi sai bước và ghi đè | SQL cho phép nhảy bước | Trung bình | Antigravity | Codex | Antigravity | 1 | Đóng |
| BUG-011 | NFR-03 | DB | Cấp thử SELECT cho anon trong giao dịch thử | Không thấy lịch sử migration | Đọc được 2 dòng khi được cấp quyền | Trung bình | Antigravity | Codex | Antigravity | 1 | Đóng |
| BUG-012 | E01-REQ-08..09 | O M | Dán -1000 hoặc 1.5 vào giá, phụ thu hoặc giá topping | Từ chối giá không hợp lệ | Hàm lọc biến thành 1000 hoặc 15 trước khi kiểm tra | Nghiêm trọng | Codex | Antigravity | Codex | 1 | Đóng |
| BUG-013 | E01-REQ-10 | M B | Quản lý mở sửa món, pha chế báo hết, quản lý chỉ sửa tên rồi lưu | Giữ trạng thái hết | Đọc mã thấy PATCH luôn gửi trạng thái cũ cho cả món và topping | Cao | Codex | Antigravity | Codex | 1 | Đóng |
| BUG-014 | E01-REQ-03 | O M | Bấm đăng xuất ở khu quản trị khi mất kết nối | Cảnh báo chưa đăng xuất và cho thử lại | AdminShell chuyển về đăng nhập cả khi yêu cầu thất bại, phiên có thể còn hiệu lực | Cao | Codex | Antigravity | Codex | 1 | Đóng |
