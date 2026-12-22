# Lỗi

| Mã | FR | Actor | Các bước gây lỗi | Mong đợi | Thực tế | Mức | Người tìm | Người sửa | Người kiểm tra | Vòng | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|---|---|
| BUG-001 | E01-REQ-07 | C | Gửi nhiều PIN sai cùng lúc | Khóa sau 5 lần | Bộ đếm đọc ngoài giao dịch, bị ghi đè (đã tái hiện trước sửa) | Nghiêm trọng | Codex | Codex | Claude | 1 | Đóng |
| BUG-002 | E01-REQ-05 | O | Hai chủ quán bị hạ quyền cùng lúc | Luôn còn 1 chủ quán | Đếm chủ quán ngoài giao dịch (đã tái hiện trước sửa) | Nghiêm trọng | Codex | Codex | Claude | 1 | Đóng |
| BUG-003 | E01-REQ-01 | | Chạy lại `npm run db:seed` | Không đổi tài khoản đã có | Ghi đè mật khẩu, PIN và mở lại tài khoản bị khóa; mật khẩu mặc định nằm trong code | Nghiêm trọng | Codex | Codex | Claude | 1 | Đóng |
| BUG-004 | E01-REQ-04 | Tất cả | Thử sai mật khẩu liên tục | Khóa 5 phút sau 5 lần | Không giới hạn | Cao | Codex | Codex | Claude | 1 | Đóng |
| BUG-005 | E01-REQ-03 | Tất cả | Dùng app hơn 1 giờ mà không gọi `/auth/me` | Phiên trượt đủ 12 giờ | Database gia hạn nhưng cookie thì không | Cao | Codex | Codex | Claude | 1 | Đóng |
| BUG-006 | E01-REQ-05 | M | Xem danh sách nhân sự | Chỉ thấy Thu ngân, Pha chế | Thấy cả Chủ quán, Quản lý | Cao | Codex | Codex | Claude | 1 | Đóng |
| BUG-007 | NFR-03 | Tất cả | Gửi JSON hỏng; tạo trùng tên đăng nhập cùng lúc | 400; 409 | 500 | Trung bình | Codex | Codex | Claude | 1 | Đóng |
| BUG-008 | E01-REQ-05 | O M | Đổi mật khẩu hoặc vai trò nhân sự | Phiên cũ bị thu hồi | Chỉ thu hồi khi khóa tài khoản | Cao | Codex | Codex | Claude | 1 | Đóng |
| BUG-009 | E02-REQ-02 | C | Gửi lại cùng khóa, đổi thời điểm tạo nháp 1 ms | 409 | Nhận lại 201 | Cao | Antigravity | Codex | Antigravity | 1 | Đóng |
| BUG-010 | E03-REQ-02, E03-REQ-07 | DB | Cập nhật món đã thu từ chờ sang xong, sửa mốc nhận | Chặn đổi sai bước và ghi đè | SQL cho phép nhảy bước | Trung bình | Antigravity | Codex | Antigravity | 1 | Đóng |
| BUG-011 | NFR-03 | DB | Cấp thử SELECT cho anon trong giao dịch thử | Không thấy lịch sử migration | Đọc được 2 dòng khi được cấp quyền | Trung bình | Antigravity | Codex | Antigravity | 1 | Đóng |
| BUG-012 | E01-REQ-08..09 | O M | Dán -1000 hoặc 1.5 vào giá, phụ thu hoặc giá topping | Từ chối giá không hợp lệ | Hàm lọc biến thành 1000 hoặc 15 trước khi kiểm tra | Nghiêm trọng | Codex | Antigravity | Codex | 1 | Đóng |
| BUG-013 | E01-REQ-10 | M B | Quản lý mở sửa món, pha chế báo hết, quản lý chỉ sửa tên rồi lưu | Giữ trạng thái hết | Đọc mã thấy PATCH luôn gửi trạng thái cũ cho cả món và topping | Cao | Codex | Antigravity | Codex | 1 | Đóng |
| BUG-014 | E01-REQ-03 | O M | Bấm đăng xuất ở khu quản trị khi mất kết nối | Cảnh báo chưa đăng xuất và cho thử lại | AdminShell chuyển về đăng nhập cả khi yêu cầu thất bại, phiên có thể còn hiệu lực | Cao | Codex | Antigravity | Codex | 1 | Đóng |
| BUG-015 | E01-REQ-08 | O M | O đổi giá L và thêm XL trong khi M chỉ sửa tên cỡ M, M lưu bản cũ | 409, giữ giá mới và XL | Tái hiện trước sửa, máy chủ nhận bản cũ 200 | Cao | Claude | Codex, Antigravity | Claude | 1 | Đóng |
| BUG-016 | INV-6 | DB | Chèn dòng hoặc chuyển dòng từ đơn mở vào đơn đã thu, thêm khoản thu sau khi chốt đơn | Không đổi sổ đã thu | Tái hiện 5/5 ca trước sửa, kể cả thêm topping và ghi thu khi đơn còn mở | Trung bình | Claude | Codex | Claude | 1 | Đóng |
| BUG-017 | NFR-03 | O M | Đổi giá, vai trò hoặc mật khẩu rồi xem nhật ký | Đối chiếu SEC-08 cũ, không lưu bí mật | Rà mã thấy thiếu sự kiện giá và chi tiết thay đổi nhân sự, chưa tái hiện | Trung bình | Claude | Codex | Claude | 1 | Mới, rà phạm vi trước T-040 |
| BUG-018 | E01-REQ-04 | Tất cả | Đăng nhập tên chứa ký tự NUL hoặc tên không có | Trả 400 nếu sai định dạng, không để lộ tài khoản qua thời gian xử lý | Có nguy cơ lỗi 500 và thời gian phản hồi khác nhau theo mã, chưa tái hiện | Thấp | Claude | Codex | Claude | 1 | Mới |
| BUG-019 | E01-REQ-11 | O M C | Yêu cầu tải sơ đồ bị treo | Báo mất kết nối, tiếp tục tải lại | Không có hạn chờ nên các lượt sau bị bỏ qua | Trung bình | Claude | Antigravity | Codex | 1 | Đóng |
| BUG-020 | E01-REQ-11 | O M C | Lần tải đầu lỗi | Chỉ báo lỗi | Hiện thêm thông báo không có bàn hoặc khu | Thấp | Claude | Antigravity | Codex | 1 | Đóng |
| BUG-021 | E01-REQ-11 | B | Tab khác đổi sang pha chế, tải sơ đồ nhận 403 | Ẩn dữ liệu cũ và kiểm tra lại quyền | Vẫn hiện sơ đồ cũ kèm nhãn mất kết nối | Thấp | Claude | Antigravity | Codex | 1 | Đóng |
| BUG-022 | E02-REQ-02, E02-REQ-10 | C | Giữ mã, hiện VietQR trước nửa đêm, khách chuyển khoản, gửi đơn sau nửa đêm | Đơn được tạo với mã đã giữ | Rà mã và chạy thử với mã ngày trước: API-21 chỉ nhận mã của đúng ngày hiện tại, gửi lại bao nhiêu lần cũng 409 | Trung bình | Claude | Codex | Claude | 1 | Đóng |
| BUG-023 | NFR-03 | C | Gửi mã tham chiếu thẻ, danh sách topping hoặc từ khóa tìm kiếm rất dài | 400 | Schema không giới hạn độ dài | Thấp | Claude | Codex | Claude | 1 | Đóng |
