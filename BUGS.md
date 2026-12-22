# Lỗi

| Mã | FR | Actor | Các bước gây lỗi | Mong đợi | Thực tế | Mức | Người tìm | Người sửa | Người kiểm tra | Vòng | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-001 | E01-REQ-07 | C | Gửi nhiều PIN sai cùng lúc | Khóa sau 5 lần | Bộ đếm đọc ngoài giao dịch, bị ghi đè (đọc code, chưa tái hiện) | Nghiêm trọng | Codex | Codex | Claude | 1 | Mới |
| BUG-002 | E01-REQ-05 | O | Hai chủ quán bị hạ quyền cùng lúc | Luôn còn 1 chủ quán | Đếm chủ quán ngoài giao dịch (đọc code, chưa tái hiện) | Nghiêm trọng | Codex | Codex | Claude | 1 | Mới |
| BUG-003 | E01-REQ-01 | | Chạy lại `npm run db:seed` | Không đổi tài khoản đã có | Ghi đè mật khẩu, PIN và mở lại tài khoản bị khóa; mật khẩu mặc định nằm trong code | Nghiêm trọng | Codex | Codex | Claude | 1 | Mới |
| BUG-004 | E01-REQ-04 | Tất cả | Thử sai mật khẩu liên tục | Khóa 5 phút sau 5 lần | Không giới hạn | Cao | Codex | Codex | Claude | 1 | Mới |
| BUG-005 | E01-REQ-03 | Tất cả | Dùng app hơn 1 giờ mà không gọi `/auth/me` | Phiên trượt đủ 12 giờ | Database gia hạn nhưng cookie thì không | Cao | Codex | Codex | Claude | 1 | Mới |
| BUG-006 | E01-REQ-05 | M | Xem danh sách nhân sự | Chỉ thấy Thu ngân, Pha chế | Thấy cả Chủ quán, Quản lý | Cao | Codex | Codex | Claude | 1 | Mới |
| BUG-007 | NFR-03 | Tất cả | Gửi JSON hỏng; tạo trùng tên đăng nhập cùng lúc | 400; 409 | 500 | Trung bình | Codex | Codex | Claude | 1 | Mới |
| BUG-008 | E01-REQ-05 | O M | Đổi mật khẩu hoặc vai trò nhân sự | Phiên cũ bị thu hồi | Chỉ thu hồi khi khóa tài khoản | Cao | Codex | Codex | Claude | 1 | Mới |
